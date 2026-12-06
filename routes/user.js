const express = require('express');
const { protect } = require('../middleware/authmiddleware');
const db = require('../db');

const router = express.Router();

// Get current coin balance
router.get('/balance', protect, async (req, res) => {
    try {
        const [users] = await db.execute('SELECT coin_balance FROM users WHERE id = ?', [req.user.id]);
        
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({ coin_balance: users[0].coin_balance });
    } catch (error) {
        console.error('Get balance error:', error);
        res.status(500).json({ message: 'Server error getting balance' });
    }
});

// Deduct coins for sync
router.post('/deduct', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const deductionAmount = 3;

        // Get current balance
        const [users] = await db.execute('SELECT coin_balance FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        let currentBalance = users[0].coin_balance;

        if (currentBalance < deductionAmount) {
            return res.status(400).json({ message: `Insufficient coins. You need at least ${deductionAmount} coins, but you have ${currentBalance}.` });
        }

        // Update balance
        await db.execute('UPDATE users SET coin_balance = coin_balance - ? WHERE id = ?', [deductionAmount, userId]);
        
        const newBalance = currentBalance - deductionAmount;

        res.json({ message: 'Coins deducted successfully', newBalance });
    } catch (error) {
        console.error('Deduct coins error:', error);
        res.status(500).json({ message: 'Server error deducting coins' });
    }
});

// Upgrade to owner role
router.post('/upgrade', protect, async (req, res) => {
    try {
        const userId = req.user.id;
        const { company_name, store_lat, store_long, radius_meters } = req.body;

        if (!company_name) {
            return res.status(400).json({ message: 'Company name is required' });
        }

        // Get current user
        const [users] = await db.execute('SELECT role FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (users[0].role === 'owner') {
            return res.status(400).json({ message: 'User is already an owner' });
        }

        // Generate company code
        const companyCode = company_name.toUpperCase().replace(/\s+/g, '-').slice(0, 10) + '-' + Math.floor(100 + Math.random() * 900);

        // Update user with role, company code, and optional geofence data
        await db.execute(
            'UPDATE users SET role = ?, company_code = ?, store_lat = ?, store_long = ?, radius_meters = ? WHERE id = ?',
            ['owner', companyCode, store_lat || null, store_long || null, radius_meters || 100, userId]
        );

        res.json({ message: 'Upgraded to owner successfully', role: 'owner', company_code: companyCode });
    } catch (error) {
        console.error('Upgrade error:', error);
        res.status(500).json({ message: 'Server error upgrading user' });
    }
});

module.exports = router;
