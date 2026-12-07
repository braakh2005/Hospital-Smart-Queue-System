
const db = require('../config/db');

// 1. Patient creates a ticket
const createTicket = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const departmentId = Number(req.body.department_id);
        const patientId = req.user.id;

        if (!Number.isInteger(departmentId) || departmentId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Valid department_id is required'
            });
        }

        await connection.beginTransaction();

        // Lock department to prevent duplicate sequence numbers
        const [departments] = await connection.query(
            `SELECT id, name
             FROM departments
             WHERE id = ? AND is_active = 1
             FOR UPDATE`,
            [departmentId]
        );

        if (departments.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: 'Department not found or inactive'
            });
        }

        const [dateRows] = await connection.query(
            "SELECT DATE_FORMAT(CURDATE(), '%Y%m%d') AS day_key"
        );

        const dayKey = dateRows[0].day_key;

        const [countRows] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM tickets
             WHERE department_id = ?
             AND ticket_date = CURDATE()`,
            [departmentId]
        );

        const sequence = Number(countRows[0].total) + 1;

        const ticketNumber =
            `D${departmentId}-${dayKey}-${String(sequence).padStart(3, '0')}`;

        const [result] = await connection.query(
            `INSERT INTO tickets
             (ticket_number, patient_id, department_id, ticket_date, status)
             VALUES (?, ?, ?, CURDATE(), 'WAITING')`,
            [ticketNumber, patientId, departmentId]
        );

        await connection.query(
            `INSERT INTO queue_history
             (ticket_id, action, performed_by, notes)
             VALUES (?, ?, ?, ?)`,
            [
                result.insertId,
                'CREATED',
                patientId,
                'Patient created a new queue ticket'
            ]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Ticket created successfully',
            ticket: {
                id: result.insertId,
                ticket_number: ticketNumber,
                department: departments[0].name,
                status: 'WAITING'
            }
        });

    } catch (error) {
        await connection.rollback();

        console.error('Create ticket error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to create ticket'
        });

    } finally {
        connection.release();
    }
};


// 2. Patient views own tickets
const getMyTickets = async (req, res) => {
    try {
        const [tickets] = await db.query(
            `SELECT
                t.id,
                t.ticket_number,
                t.department_id,
                d.name AS department_name,
                t.counter_id,
                t.status,
                t.ticket_date,
                t.created_at,
                t.called_at,
                t.completed_at
             FROM tickets t
             JOIN departments d ON d.id = t.department_id
             WHERE t.patient_id = ?
             ORDER BY t.created_at DESC`,
            [req.user.id]
        );

        res.json({
            success: true,
            count: tickets.length,
            tickets
        });

    } catch (error) {
        console.error('Get my tickets error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve tickets'
        });
    }
};


// 3. Staff calls the next patient
const callNextTicket = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const departmentId = Number(req.params.departmentId);
        const staffId = req.user.id;

        if (!Number.isInteger(departmentId) || departmentId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID'
            });
        }

        await connection.beginTransaction();

        // Find and lock this staff member's active counter
        const [counters] = await connection.query(
            `SELECT id, counter_name
             FROM counters
             WHERE department_id = ?
             AND assigned_staff_id = ?
             AND is_active = 1
             LIMIT 1
             FOR UPDATE`,
            [departmentId, staffId]
        );

        if (counters.length === 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: 'No active counter assigned to this staff member'
            });
        }

        const counter = counters[0];

        const [tickets] = await connection.query(
            `SELECT id, ticket_number, patient_id
             FROM tickets
             WHERE department_id = ?
             AND ticket_date = CURDATE()
             AND status = 'WAITING'
             ORDER BY created_at ASC, id ASC
             LIMIT 1
             FOR UPDATE`,
            [departmentId]
        );

        if (tickets.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: 'No waiting patients'
            });
        }

        const ticket = tickets[0];

        await connection.query(
            `UPDATE tickets
             SET status = 'CALLED',
                 counter_id = ?,
                 assigned_staff_id = ?,
                 called_at = NOW()
             WHERE id = ?`,
            [counter.id, staffId, ticket.id]
        );

        await connection.query(
            `INSERT INTO queue_history
             (ticket_id, action, performed_by, notes)
             VALUES (?, ?, ?, ?)`,
            [
                ticket.id,
                'CALLED',
                staffId,
                `Called at ${counter.counter_name}`
            ]
        );

        await connection.commit();

        res.json({
            success: true,
            message: 'Next patient called successfully',
            ticket: {
                id: ticket.id,
                ticket_number: ticket.ticket_number,
                counter_name: counter.counter_name,
                status: 'CALLED'
            }
        });

    } catch (error) {
        await connection.rollback();

        console.error('Call next error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to call next patient'
        });

    } finally {
        connection.release();
    }
};


// 4. Staff updates ticket status
const updateTicketStatus = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const ticketId = Number(req.params.id);
        const { status } = req.body;
        const user = req.user;

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid ticket ID'
            });
        }

        if (!['IN_SERVICE', 'COMPLETED'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Status must be IN_SERVICE or COMPLETED'
            });
        }

        await connection.beginTransaction();

        const [tickets] = await connection.query(
            `SELECT id, status, assigned_staff_id
             FROM tickets
             WHERE id = ?
             FOR UPDATE`,
            [ticketId]
        );

        if (tickets.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: 'Ticket not found'
            });
        }

        const ticket = tickets[0];

        if (
            user.role !== 'ADMIN' &&
            ticket.assigned_staff_id !== user.id
        ) {
            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: 'You cannot update this ticket'
            });
        }

        const validTransition =
            (ticket.status === 'CALLED' && status === 'IN_SERVICE') ||
            (ticket.status === 'IN_SERVICE' && status === 'COMPLETED');

        if (!validTransition) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: `Cannot change status from ${ticket.status} to ${status}`
            });
        }

        await connection.query(
            `UPDATE tickets
             SET status = ?,
                 completed_at = CASE
                    WHEN ? = 'COMPLETED' THEN NOW()
                    ELSE completed_at
                 END
             WHERE id = ?`,
            [status, status, ticketId]
        );

        await connection.query(
            `INSERT INTO queue_history
             (ticket_id, action, performed_by, notes)
             VALUES (?, ?, ?, ?)`,
            [
                ticketId,
                status,
                user.id,
                `Ticket status changed to ${status}`
            ]
        );

        await connection.commit();

        res.json({
            success: true,
            message: 'Ticket status updated successfully',
            ticket: {
                id: ticketId,
                status
            }
        });

    } catch (error) {
        await connection.rollback();

        console.error('Update ticket error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to update ticket'
        });

    } finally {
        connection.release();
    }
};


// 5. View ticket history
const getTicketHistory = async (req, res) => {
    try {
        const ticketId = Number(req.params.id);

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid ticket ID'
            });
        }

        const [tickets] = await db.query(
            `SELECT id, patient_id, assigned_staff_id
             FROM tickets
             WHERE id = ?`,
            [ticketId]
        );

        if (tickets.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Ticket not found'
            });
        }

        const ticket = tickets[0];
        const user = req.user;

        const canView =
            user.role === 'ADMIN' ||
            user.id === ticket.patient_id ||
            (
                user.role === 'STAFF' &&
                user.id === ticket.assigned_staff_id
            );

        if (!canView) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }

        const [history] = await db.query(
            `SELECT id, ticket_id, action, performed_by, notes, created_at
             FROM queue_history
             WHERE ticket_id = ?
             ORDER BY created_at ASC, id ASC`,
            [ticketId]
        );

        res.json({
            success: true,
            history
        });

    } catch (error) {
        console.error('Ticket history error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve ticket history'
        });
    }
};


module.exports = {
    createTicket,
    getMyTickets,
    callNextTicket,
    updateTicketStatus,
    getTicketHistory
};
