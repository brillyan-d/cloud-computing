const express = require('express');
const crypto = require('crypto');
const midtransClient = require('midtrans-client');
const db = require('../db');

const router = express.Router();

// ============================================
// Midtrans Configuration
// ============================================
const SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || '';

if (!SERVER_KEY) {
    console.warn('[Payment Controller] Warning: MIDTRANS_SERVER_KEY is not set in environment variables.');
}

const snap = new midtransClient.Snap({
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    serverKey: SERVER_KEY,
    clientKey: process.env.MIDTRANS_CLIENT_KEY || ''
});

// ============================================
// Coin package mapping
// Maps a payment amount (IDR) to a coin quantity.
// ============================================
const COIN_PACKAGES = {
    15000: 27,
    25000: 50,
    45000: 100,
};

/**
 * Verify Midtrans notification signature.
 *
 * Midtrans sends a SHA-512 hash of:
 *   order_id + status_code + gross_amount + serverKey
 *
 * We recompute this hash and compare it to the
 * `signature_key` field in the notification payload.
 *
 * @returns {boolean} true if signature is valid
 */
function verifySignature(notification) {
    const { order_id, status_code, gross_amount, signature_key } = notification;

    if (!order_id || !status_code || !gross_amount || !signature_key) {
        return false;
    }

    const payload = order_id + status_code + gross_amount + SERVER_KEY;
    const computedHash = crypto.createHash('sha512').update(payload).digest('hex');

    return computedHash === signature_key;
}

/**
 * POST /api/payment/token
 *
 * Request body:
 *   - user_id  (number, required) — the ID of the paying user
 *   - amount   (number, required) — gross amount in IDR (e.g. 15000)
 *
 * Response:
 *   - token    (string) — Midtrans Snap transaction token
 *   - order_id (string) — unique order identifier
 */
router.post('/token', async (req, res) => {
    // --------------------------------------------------
    // 1. Validate request body
    // --------------------------------------------------
    const { user_id, amount } = req.body;

    if (!user_id) {
        return res.status(400).json({
            success: false,
            message: 'user_id is required.'
        });
    }

    if (!amount || isNaN(amount) || Number(amount) <= 0) {
        return res.status(400).json({
            success: false,
            message: 'A valid positive amount is required.'
        });
    }

    const grossAmount = Number(amount);

    let connection;

    try {
        // --------------------------------------------------
        // 2. Verify the user exists in the database
        // --------------------------------------------------
        connection = await db.getConnection();

        const [users] = await connection.execute(
            'SELECT id, username, coin_balance FROM users WHERE id = ?',
            [user_id]
        );

        if (users.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: `User with id ${user_id} not found.`
            });
        }

        const user = users[0];

        // --------------------------------------------------
        // 3. Determine coin amount from the package map
        // --------------------------------------------------
        const coinAmount = COIN_PACKAGES[grossAmount] || Math.floor(grossAmount / 600);

        // --------------------------------------------------
        // 4. Generate a unique order_id: KLOP-TIMESTAMP-USERID
        // --------------------------------------------------
        const timestamp = Date.now();
        const orderId = `KLOP-${timestamp}-${user_id}`;

        // --------------------------------------------------
        // 5. Save the transaction as 'pending' in MySQL
        // --------------------------------------------------
        await connection.execute(
            `INSERT INTO transactions (order_id, user_id, amount, coin_amount, status)
             VALUES (?, ?, ?, ?, 'pending')`,
            [orderId, user_id, grossAmount, coinAmount]
        );

        // --------------------------------------------------
        // 6. Build Midtrans Snap transaction parameters
        // --------------------------------------------------
        const transactionParams = {
            transaction_details: {
                order_id: orderId,
                gross_amount: grossAmount
            },
            customer_details: {
                first_name: user.username || `User-${user_id}`,
                // Add more fields (email, phone) if available
            },
            // Optional: restrict available payment channels
            // enabled_payments: ['gopay', 'bank_transfer', 'credit_card'],
        };

        // --------------------------------------------------
        // 7. Create the Snap transaction and get the token
        // --------------------------------------------------
        const transaction = await snap.createTransaction(transactionParams);

        connection.release();

        return res.status(201).json({
            success: true,
            token: transaction.token,
            order_id: orderId,
            redirect_url: transaction.redirect_url
        });
    } catch (error) {
        // Release connection on error if it was acquired
        if (connection) {
            try { connection.release(); } catch (_) { /* already released */ }
        }

        console.error('[Payment Controller] Error creating transaction token:', error);

        // Differentiate between Midtrans errors and DB errors
        if (error.httpStatusCode) {
            // Midtrans API error
            return res.status(502).json({
                success: false,
                message: 'Payment gateway error. Please try again later.',
                detail: error.message
            });
        }

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Duplicate order. Please retry.'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Internal server error while creating payment token.'
        });
    }
});

// ============================================
// Midtrans Notification Handler
// POST /api/payment/notification
//
// Midtrans will POST here whenever a transaction
// status changes. This endpoint:
//   1. Verifies the SHA-512 signature
//   2. Looks up the transaction in our DB
//   3. Maps the status:
//      - settlement / capture → 'success'  + credit coins
//      - deny                 → 'deny'
//      - expire               → 'expire'
//      - cancel               → 'cancel'
//      - pending              → 'pending'  (no change)
//   4. Returns 200 OK to Midtrans
// ============================================
router.post('/notification', async (req, res) => {
    let connection;

    try {
        const notification = req.body;

        // --------------------------------------------------
        // 1. Verify signature using Server Key
        // --------------------------------------------------
        if (!verifySignature(notification)) {
            console.warn('[Notification] ⚠ Invalid signature — rejecting.');
            return res.status(403).json({ message: 'Invalid signature' });
        }

        const orderId           = notification.order_id;
        const transactionStatus = notification.transaction_status;
        const fraudStatus       = notification.fraud_status;
        const grossAmount       = Number(notification.gross_amount) || 0;

        console.log(
            `[Notification] Order: ${orderId} | Status: ${transactionStatus} | Fraud: ${fraudStatus} | Amount: ${grossAmount}`
        );

        // --------------------------------------------------
        // 2. Look up the transaction in our database
        // --------------------------------------------------
        connection = await db.getConnection();

        const [rows] = await connection.execute(
            'SELECT * FROM transactions WHERE order_id = ?',
            [orderId]
        );

        if (rows.length === 0) {
            connection.release();
            console.warn(`[Notification] Order ${orderId} not found in DB.`);
            // Still return 200 so Midtrans doesn't keep retrying
            return res.status(200).json({ message: 'Order not found — ignored' });
        }

        const trx = rows[0];

        // --------------------------------------------------
        // 3. Prevent duplicate processing
        //    If we already marked it 'success', skip.
        // --------------------------------------------------
        if (trx.status === 'success') {
            connection.release();
            console.log(`[Notification] Order ${orderId} already processed as success.`);
            return res.status(200).json({ message: 'Already processed' });
        }

        // --------------------------------------------------
        // 4. Map Midtrans status → local status
        // --------------------------------------------------
        let newStatus = trx.status; // default: keep current
        let shouldCreditCoins = false;

        if (transactionStatus === 'settlement') {
            // Bank transfer, e-wallet, etc. confirmed
            newStatus = 'success';
            shouldCreditCoins = true;
        } else if (transactionStatus === 'capture') {
            // Credit card — only credit if fraud check passed
            if (fraudStatus === 'accept') {
                newStatus = 'success';
                shouldCreditCoins = true;
            } else {
                // fraudStatus === 'challenge' or 'deny'
                newStatus = 'challenge';
            }
        } else if (transactionStatus === 'deny') {
            newStatus = 'deny';
        } else if (transactionStatus === 'expire') {
            newStatus = 'expire';
        } else if (transactionStatus === 'cancel') {
            newStatus = 'cancel';
        } else if (transactionStatus === 'pending') {
            newStatus = 'pending';
        }

        // --------------------------------------------------
        // 5. Determine coin amount to credit
        //    Use the coin_amount already stored in the tx,
        //    or fall back to the COIN_PACKAGES map.
        // --------------------------------------------------
        const coinsToCredit = trx.coin_amount
            || COIN_PACKAGES[grossAmount]
            || Math.floor(grossAmount / 600);

        // --------------------------------------------------
        // 6. Atomic DB update: status + coin credit
        // --------------------------------------------------
        await connection.beginTransaction();

        try {
            // Update transaction status
            await connection.execute(
                'UPDATE transactions SET status = ? WHERE order_id = ?',
                [newStatus, orderId]
            );

            // Credit coins only on successful payment
            if (shouldCreditCoins) {
                await connection.execute(
                    'UPDATE users SET coin_balance = coin_balance + ? WHERE id = ?',
                    [coinsToCredit, trx.user_id]
                );
                console.log(
                    `[Notification] ✓ Credited ${coinsToCredit} coins to user ${trx.user_id} (Order: ${orderId})`
                );
            } else {
                console.log(
                    `[Notification] Order ${orderId} updated to '${newStatus}' — no coins credited.`
                );
            }

            await connection.commit();
        } catch (dbError) {
            await connection.rollback();
            throw dbError;
        }

        connection.release();

        // --------------------------------------------------
        // 7. Always return 200 OK to Midtrans
        // --------------------------------------------------
        return res.status(200).json({ status: 'OK' });

    } catch (error) {
        if (connection) {
            try { connection.release(); } catch (_) { /* already released */ }
        }

        console.error('[Notification] Processing error:', error);

        // Still return 200 to prevent Midtrans from endlessly retrying
        // on a server-side bug. Log the error for investigation.
        return res.status(200).json({ status: 'OK', note: 'Error logged server-side' });
    }
});

module.exports = router;
