
const express = require('express');
const router = express.Router();

const verifyToken = require('../middleware/auth.middleware');
const authorizeRoles = require('../middleware/role.middleware');

const {
    createTicket,
    getMyTickets,
    callNextTicket,
    updateTicketStatus,
    getTicketHistory
} = require('../controllers/ticket.controller');

// Patient creates a ticket
router.post(
    '/',
    verifyToken,
    authorizeRoles('PATIENT'),
    createTicket
);

// Patient views own tickets
router.get(
    '/my-tickets',
    verifyToken,
    authorizeRoles('PATIENT'),
    getMyTickets
);

// Staff calls next patient
router.get(
    '/next/:departmentId',
    verifyToken,
    authorizeRoles('STAFF'),
    callNextTicket
);

// Staff or Admin updates ticket
router.patch(
    '/:id/status',
    verifyToken,
    authorizeRoles('STAFF', 'ADMIN'),
    updateTicketStatus
);

// View ticket history
router.get(
    '/:id/history',
    verifyToken,
    getTicketHistory
);

module.exports = router;
