
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const verifyToken = require('./middleware/auth.middleware');
const departmentRoutes = require('./routes/department.routes');
const app = express();


app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({
        message: 'Hospital Smart Queue API is running'
    });
});

// Database test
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
        console.error(error.message);

        res.status(500).json({
            success: false,
            message: 'Database connection failed'
        });
    }
});

// Authentication routes
app.use('/api/auth', authRoutes);

// Protected user route
app.get('/api/auth/me', verifyToken, (req, res) => {
    res.json({
        success: true,
        message: 'Authenticated user',
        user: req.user
    });
});

const PORT = process.env.PORT || 3000;

app.use('/api/departments', departmentRoutes);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
