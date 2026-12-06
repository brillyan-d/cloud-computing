-- ============================================
-- KLOP DATABASE SCHEMA
-- Jalankan script ini di MySQL Anda
-- ============================================

CREATE DATABASE IF NOT EXISTS klop_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE klop_db;

-- Tabel Users
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    coin_balance INT NOT NULL DEFAULT 11,
    role VARCHAR(50) DEFAULT 'casual',
    company_code VARCHAR(50) DEFAULT NULL,
    monthly_salary DECIMAL(10, 2) DEFAULT NULL,
    store_lat DECIMAL(10, 8) DEFAULT NULL,
    store_long DECIMAL(11, 8) DEFAULT NULL,
    radius_meters INT DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabel Transactions (untuk Midtrans)
CREATE TABLE IF NOT EXISTS transactions (
    order_id VARCHAR(255) PRIMARY KEY,
    user_id INT NOT NULL,
    amount INT NOT NULL,
    coin_amount INT NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Tabel Attendance (dari Python app)
CREATE TABLE IF NOT EXISTS attendance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    company_code VARCHAR(50) NOT NULL,
    employee_id INT NOT NULL,
    hours_worked DECIMAL(5, 2) NOT NULL DEFAULT 0,
    date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES users(id) ON DELETE CASCADE
);
