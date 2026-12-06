const db = require('./db');

async function migrate() {
    try {
        await db.execute("ALTER TABLE users ADD COLUMN position VARCHAR(100) DEFAULT NULL");
        console.log("Added column 'position' to 'users'.");
    } catch (e) {
        console.log("'position' column may already exist: ", e.message);
    }
    process.exit(0);
}

migrate();
