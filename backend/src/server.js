
const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Database
const db = require('./config/db');

// Routes
const authRoutes = require('./routes/auth.routes');
const departmentRoutes = require('./routes/department.routes');
const ticketRoutes = require('./routes/ticket.routes');

// Middleware
const verifyToken = require('./middleware/auth.middleware');

const app = express();

// ===============================
// Global Middleware
// ===============================

app.use(cors());
app.use(express.json());

// ===============================
// Home Route
// ===============================

app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Hospital Smart Queue API is running'
    });
});

// ===============================
// Database Connection Test
// ===============================

app.get('/api/db-test', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT DATABASE() AS database_name'
        );

        res.json({
            success: true,
            message: 'MySQL connected successfully',
            database: rows[0].database_name
        });

    } catch (error) {
        console.error('Database error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Database connection failed'
        });
    }
});

// ===============================
// Authentication Routes
// ===============================

app.use('/api/auth', authRoutes);

// Get Current Authenticated User
app.get('/api/auth/me', verifyToken, (req, res) => {
    res.json({
        success: true,
        message: 'Authenticated user',
        user: req.user
    });
});

// ===============================
// Department Routes
// ===============================

app.use('/api/departments', departmentRoutes);

// ===============================
// Ticket Routes (Protected)
// ===============================

app.use('/api/tickets', verifyToken, ticketRoutes);

// ===============================
// 404 Route
// ===============================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found'
    });
});

// ===============================
// Start Server
// ===============================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log('================================');
    console.log('Hospital Smart Queue API');
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('Database: MySQL');
    console.log('================================');
});
