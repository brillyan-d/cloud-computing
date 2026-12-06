const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function seed() {
    let connection;

    try {
        // Step 1: Connect WITHOUT database to create it if needed
        console.log('🔌 Connecting to MySQL...');
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            port: process.env.DB_PORT || 3306,
        });
        console.log('✅ Connected to MySQL!');

        // Step 2: Create database
        console.log('📦 Creating database klop_db...');
        await connection.query('CREATE DATABASE IF NOT EXISTS klop_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        await connection.query('USE klop_db');
        console.log('✅ Database klop_db ready!');

        // Step 3: Create tables
        console.log('📋 Creating tables...');
        await connection.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT PRIMARY KEY AUTO_INCREMENT,
                username VARCHAR(255) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                coin_balance INT NOT NULL DEFAULT 11,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await connection.query(`
            CREATE TABLE IF NOT EXISTS transactions (
                order_id VARCHAR(255) PRIMARY KEY,
                user_id INT NOT NULL,
                amount INT NOT NULL,
                coin_amount INT NOT NULL DEFAULT 0,
                status VARCHAR(50) NOT NULL DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log('✅ Tables created!');

        // Step 4: Seed default user
        console.log('👤 Seeding default user...');
        const username = 'admin';
        const password = 'admin123';

        // Check if user already exists
        const [existing] = await connection.execute('SELECT id FROM users WHERE username = ?', [username]);

        if (existing.length > 0) {
            console.log('ℹ️  User "admin" already exists, skipping...');
        } else {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            await connection.execute(
                'INSERT INTO users (username, password, coin_balance) VALUES (?, ?, ?)',
                [username, hashedPassword, 50]
            );
            console.log('✅ User seeded!');
        }

        // Done
        console.log('\n🎉 ==========================================');
        console.log('   DATABASE SETUP COMPLETE!');
        console.log('   ==========================================');
        console.log('   Login dengan:');
        console.log('   👤 Username: admin');
        console.log('   🔑 Password: admin123');
        console.log('   🪙 Koin    : 50');
        console.log('   ==========================================\n');

    } catch (error) {
        console.error('\n❌ ERROR:', error.message);

        if (error.code === 'ECONNREFUSED') {
            console.error('\n💡 MySQL belum nyala! Pastikan:');
            console.error('   1. Buka XAMPP Control Panel');
            console.error('   2. Klik tombol "Start" pada MySQL');
            console.error('   3. Jalankan script ini lagi\n');
        } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('\n💡 Password MySQL salah! Edit file .env:');
            console.error('   DB_PASSWORD=password_mysql_kamu\n');
        }
    } finally {
        if (connection) await connection.end();
        process.exit(0);
    }
}

seed();
