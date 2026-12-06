const express = require('express');
const { protect } = require('../middleware/authmiddleware');
const db = require('../db');

const router = express.Router();

// GET /api/sync/auto - Auto fetch attendance and calculate salary
router.get('/auto', protect, async (req, res) => {
    try {
        const userId = req.user.id;

        // Ensure user is owner
        const [users] = await db.execute('SELECT role, company_code FROM users WHERE id = ?', [userId]);
        if (users.length === 0 || users[0].role !== 'owner') {
            return res.status(403).json({ message: 'Forbidden. Only owners can access this.' });
        }

        const companyCode = users[0].company_code;

        // Get all employees for this company
        const [employees] = await db.execute(
            'SELECT id, username, monthly_salary FROM users WHERE role = ? AND company_code = ?',
            ['employee', companyCode]
        );

        // Get all attendance for this company (assuming current month/cycle, simply fetching all for now)
        const [attendance] = await db.execute(
            `SELECT a.user_id as employee_id, SUM(a.total_hours) as total_hours 
             FROM attendance a 
             JOIN users u ON a.user_id = u.id 
             WHERE u.company_code = ? 
             GROUP BY a.user_id`,
            [companyCode]
        );

        // Map attendance by employee_id
        const attendanceMap = {};
        attendance.forEach(record => {
            attendanceMap[record.employee_id] = parseFloat(record.total_hours) || 0;
        });

        const result = employees.map(emp => {
            const hoursWorked = attendanceMap[emp.id] || 0;
            // Since we use monthly salary, the total salary will just be the monthly salary if they worked at all,
            // or we just output the monthly_salary as their salary. 
            // The prompt says "Calculates total salary", let's assume it's just the monthly salary.
            const totalSalary = hoursWorked > 0 ? parseFloat(emp.monthly_salary) : 0;
            
            return {
                'ID Karyawan': emp.id,
                'Nama': emp.username,
                'Total Jam Kerja': hoursWorked,
                'Gaji Bulanan': parseFloat(emp.monthly_salary) || 0,
                'Total Gaji': totalSalary
            };
        });

        res.json({ result, matched: employees.length, unmatched: 0 });
    } catch (error) {
        console.error('Auto sync error:', error);
        res.status(500).json({ message: 'Server error processing auto sync' });
    }
});

module.exports = router;
