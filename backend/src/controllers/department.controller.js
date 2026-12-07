
const db = require('../config/db');

// Get all active departments
const getAllDepartments = async (req, res) => {
    try {
        const [departments] = await db.query(
            `SELECT id, name, description, created_at
             FROM departments
             WHERE is_active = 1
             ORDER BY name ASC`
        );

        res.status(200).json({
            success: true,
            count: departments.length,
            departments
        });

    } catch (error) {
        console.error('Get departments error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve departments'
        });
    }
};

// Get one department by ID
const getDepartmentById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID'
            });
        }

        const [departments] = await db.query(
            `SELECT id, name, description, created_at
             FROM departments
             WHERE id = ? AND is_active = 1`,
            [id]
        );

        if (departments.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Department not found'
            });
        }

        res.status(200).json({
            success: true,
            department: departments[0]
        });

    } catch (error) {
        console.error('Get department error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve department'
        });
    }
};

module.exports = {
    getAllDepartments,
    getDepartmentById
};
