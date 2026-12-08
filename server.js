const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const paymentRoutes = require('./routes/payment');
const ownerRoutes = require('./routes/owner');
const syncRoutes = require('./routes/sync');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/sync', syncRoutes);

// Base route
app.get('/', (req, res) => {
    res.send('KLOP API is running...');
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
const os = require('os');

app.get('/api/server-info', (req, res) => {
  res.json({
    server: process.env.SERVER_NAME || os.hostname(),
    theme: process.env.APP_THEME || 'light'
  });
});
