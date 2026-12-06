const db = require('./db');

async function migrate() {
    try {
        console.log('Starting migration...');
        
        // Add new columns to users table
        try {
            await db.execute("ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'casual'");
            console.log("Added column 'role' to 'users'.");
        } catch (e) {
            console.log("'role' column may already exist: ", e.message);
        }

        try {
            await db.execute("ALTER TABLE users ADD COLUMN company_code VARCHAR(50) DEFAULT NULL");
            console.log("Added column 'company_code' to 'users'.");
        } catch (e) {
            console.log("'company_code' column may already exist: ", e.message);
        }

        try {
            await db.execute("ALTER TABLE users ADD COLUMN monthly_salary DECIMAL(10, 2) DEFAULT NULL");
            console.log("Added column 'monthly_salary' to 'users'.");
        } catch (e) {
            console.log("'monthly_salary' column may already exist: ", e.message);
        }

        // Geofence columns
        try {
            await db.execute("ALTER TABLE users ADD COLUMN store_lat DECIMAL(10, 8) DEFAULT NULL");
            console.log("Added column 'store_lat' to 'users'.");
        } catch (e) {
            console.log("'store_lat' column may already exist: ", e.message);
        }

        try {
            await db.execute("ALTER TABLE users ADD COLUMN store_long DECIMAL(11, 8) DEFAULT NULL");
            console.log("Added column 'store_long' to 'users'.");
        } catch (e) {
            console.log("'store_long' column may already exist: ", e.message);
        }

        try {
            await db.execute("ALTER TABLE users ADD COLUMN radius_meters INT DEFAULT 100");
            console.log("Added column 'radius_meters' to 'users'.");
        } catch (e) {
            console.log("'radius_meters' column may already exist: ", e.message);
        }

        // Create attendance table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS attendance (
                id INT PRIMARY KEY AUTO_INCREMENT,
                company_code VARCHAR(50) NOT NULL,
                employee_id INT NOT NULL,
                hours_worked DECIMAL(5, 2) NOT NULL DEFAULT 0,
                date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (employee_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log("Attendance table ensured.");

        console.log('Migration completed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
