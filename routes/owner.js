const express = require('express');
const bcrypt = require('bcryptjs');
const { protect } = require('../middleware/authmiddleware');
const db = require('../db');

const router = express.Router();

// GET /api/owner/employees - Fetch all employees for owner's company_code
router.get('/employees', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        
        // Ensure user is owner
        const [users] = await db.execute('SELECT role, company_code FROM users WHERE id = ?', [userId]);
        if (users.length === 0 || users[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }
        
        const companyCode = users[0].company_code;

        // Fetch employees
        const [employees] = await db.execute(
            'SELECT id, username, role, monthly_salary, position, created_at FROM users WHERE role = ? AND company_code = ?',
            ['employee', companyCode]
        );

        res.json(employees);
    } catch (error) {
        console.error('Get employees error:', error);
        res.status(500).json({ message: 'Server error getting employees' });
    }
});

// POST /api/owner/employees - Create a new employee (inherits owner's geofence data)
router.post('/employees', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const { username, password, monthly_salary, position } = req.body;

        if (!username || !password || !monthly_salary) {
            return res.status(400).json({ message: 'Please provide all required fields' });
        }

        // Ensure user is owner — also fetch geofence data for inheritance
        const [users] = await db.execute(
            'SELECT role, company_code, store_lat, store_long, radius_meters FROM users WHERE id = ?',
            [userId]
        );
        if (users.length === 0 || users[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }

        const companyCode = users[0].company_code;
        const ownerStoreLat = users[0].store_lat;
        const ownerStoreLong = users[0].store_long;
        const ownerRadius = users[0].radius_meters || 100;

        // Check if username exists
        const [existingUser] = await db.execute('SELECT id FROM users WHERE username = ?', [username]);
        if (existingUser.length > 0) {
            return res.status(400).json({ message: 'Username already taken' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert new employee — inherits owner's geofence data
        await db.execute(
            'INSERT INTO users (username, password, role, company_code, monthly_salary, position, coin_balance, store_lat, store_long, radius_meters) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [username, hashedPassword, 'employee', companyCode, monthly_salary, position || null, 0, ownerStoreLat, ownerStoreLong, ownerRadius]
        );

        res.status(201).json({ message: 'Employee created successfully' });
    } catch (error) {
        console.error('Create employee error:', error);
        res.status(500).json({ message: 'Server error creating employee' });
    }
});

// PUT /api/owner/employees/:id - Update an employee
router.put('/employees/:id', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const employeeId = req.params.id;
        const { username, password, monthly_salary, position } = req.body;

        // Ensure user is owner
        const [owners] = await db.execute('SELECT role, company_code FROM users WHERE id = ?', [userId]);
        if (owners.length === 0 || owners[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }
        const companyCode = owners[0].company_code;

        // Ensure employee exists and belongs to this company
        const [employees] = await db.execute('SELECT id FROM users WHERE id = ? AND company_code = ? AND role = ?', [employeeId, companyCode, 'employee']);
        if (employees.length === 0) {
            return res.status(404).json({ message: 'Employee not found or unauthorized' });
        }

        // Check if username is being changed and if it already exists
        if (username) {
            const [existing] = await db.execute('SELECT id FROM users WHERE username = ? AND id != ?', [username, employeeId]);
            if (existing.length > 0) {
                return res.status(400).json({ message: 'Username already taken' });
            }
        }

        let updateQuery = 'UPDATE users SET ';
        const queryParams = [];

        if (username) { updateQuery += 'username = ?, '; queryParams.push(username); }
        if (monthly_salary) { updateQuery += 'monthly_salary = ?, '; queryParams.push(monthly_salary); }
        if (position !== undefined) { updateQuery += 'position = ?, '; queryParams.push(position || null); }
        
        if (password) {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            updateQuery += 'password = ?, ';
            queryParams.push(hashedPassword);
        }

        // Remove trailing comma and space
        updateQuery = updateQuery.slice(0, -2);
        updateQuery += ' WHERE id = ?';
        queryParams.push(employeeId);

        if (queryParams.length > 1) { // >1 because employeeId is always there
            await db.execute(updateQuery, queryParams);
        }

        res.json({ message: 'Employee updated successfully' });
    } catch (error) {
        console.error('Update employee error:', error);
        res.status(500).json({ message: 'Server error updating employee' });
    }
});

// DELETE /api/owner/employees/:id - Delete an employee permanently
router.delete('/employees/:id', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const employeeId = req.params.id;

        // Ensure user is owner
        const [owners] = await db.execute('SELECT role, company_code FROM users WHERE id = ?', [userId]);
        if (owners.length === 0 || owners[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }
        const companyCode = owners[0].company_code;

        // Ensure employee exists and belongs to this company
        const [employees] = await db.execute('SELECT id FROM users WHERE id = ? AND company_code = ? AND role = ?', [employeeId, companyCode, 'employee']);
        if (employees.length === 0) {
            return res.status(404).json({ message: 'Employee not found or unauthorized' });
        }

        // Permanently delete from database
        await db.execute('DELETE FROM users WHERE id = ?', [employeeId]);

        res.json({ message: 'Employee deleted permanently' });
    } catch (error) {
        console.error('Delete employee error:', error);
        res.status(500).json({ message: 'Server error deleting employee' });
    }
});

// GET /api/owner/geofence - Fetch owner's current geofence settings
router.get('/geofence', protect, async (req, res) => {
    try {
        const userId = req.user.id;

        const [users] = await db.execute(
            'SELECT role, store_lat, store_long, radius_meters FROM users WHERE id = ?',
            [userId]
        );
        if (users.length === 0 || users[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }

        res.json({
            store_lat: users[0].store_lat,
            store_long: users[0].store_long,
            radius_meters: users[0].radius_meters || 100,
        });
    } catch (error) {
        console.error('Get geofence error:', error);
        res.status(500).json({ message: 'Server error getting geofence data' });
    }
});

// PUT /api/owner/geofence - Update owner's store location & radius (cascades to employees)
router.put('/geofence', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const { store_lat, store_long, radius_meters } = req.body;

        if (store_lat === undefined || store_long === undefined) {
            return res.status(400).json({ message: 'store_lat and store_long are required' });
        }

        // Ensure user is owner
        const [users] = await db.execute(
            'SELECT role, company_code FROM users WHERE id = ?',
            [userId]
        );
        if (users.length === 0 || users[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }

        const companyCode = users[0].company_code;
        const finalRadius = radius_meters || 100;

        // Update owner's geofence
        await db.execute(
            'UPDATE users SET store_lat = ?, store_long = ?, radius_meters = ? WHERE id = ?',
            [store_lat, store_long, finalRadius, userId]
        );

        // Cascade to all employees under the same company_code
        await db.execute(
            'UPDATE users SET store_lat = ?, store_long = ?, radius_meters = ? WHERE company_code = ? AND role = ?',
            [store_lat, store_long, finalRadius, companyCode, 'employee']
        );

        res.json({
            message: 'Geofence updated successfully',
            store_lat,
            store_long,
            radius_meters: finalRadius,
        });
    } catch (error) {
        console.error('Update geofence error:', error);
        res.status(500).json({ message: 'Server error updating geofence' });
    }
});

module.exports = router;
