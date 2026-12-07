
CREATE DATABASE IF NOT EXISTS hospital_queue_system;

USE hospital_queue_system;

-- 1. Users Table
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    role ENUM('PATIENT', 'STAFF', 'RECEPTIONIST', 'ADMIN')
        NOT NULL DEFAULT 'PATIENT',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Departments Table
CREATE TABLE departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Counters Table
CREATE TABLE counters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    counter_name VARCHAR(50) NOT NULL,
    department_id INT NOT NULL,
    assigned_staff_id INT NULL,
    is_active BOOLEAN DEFAULT TRUE,

    FOREIGN KEY (department_id)
        REFERENCES departments(id),

    FOREIGN KEY (assigned_staff_id)
        REFERENCES users(id)
);

-- 4. Tickets Table
CREATE TABLE tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_number VARCHAR(20) NOT NULL,
    patient_id INT NOT NULL,
    department_id INT NOT NULL,
    counter_id INT NULL,
    assigned_staff_id INT NULL,

    ticket_date DATE NOT NULL,
    status ENUM(
        'WAITING',
        'CALLED',
        'IN_SERVICE',
        'COMPLETED',
        'SKIPPED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'WAITING',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    called_at DATETIME NULL,
    completed_at DATETIME NULL,

    UNIQUE KEY unique_daily_ticket
        (department_id, ticket_date, ticket_number),

    FOREIGN KEY (patient_id) REFERENCES users(id),
    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (counter_id) REFERENCES counters(id),
    FOREIGN KEY (assigned_staff_id) REFERENCES users(id)
);

-- 5. Queue History Table
CREATE TABLE queue_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    action VARCHAR(50) NOT NULL,
    performed_by INT NULL,
    notes VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (ticket_id) REFERENCES tickets(id),
    FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- Insert Hospital Departments
INSERT INTO departments (name, description) VALUES
('General Medicine', 'General medical consultations'),
('Cardiology', 'Heart and cardiovascular department'),
('Laboratory', 'Medical laboratory services'),
('Radiology', 'Medical imaging services');

-- Insert Service Counters
INSERT INTO counters (counter_name, department_id) VALUES
('GM-01', 1),
('CAR-01', 2),
('LAB-01', 3),
('RAD-01', 4);
