const express = require('express');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get dashboard analytics
router.get('/analytics', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    // Get all payments for this merchant
    const payments = Array.from(db.data.payments.values())
      .filter(p => p.userId === req.user.userId);

    // Calculate metrics
    const totalPayments = payments.length;
    const successfulPayments = payments.filter(p => p.status === 'succeeded');
    const failedPayments = payments.filter(p => p.status === 'failed');
    const pendingPayments = payments.filter(p => p.status === 'pending');

    const totalVolume = successfulPayments.reduce((sum, p) => sum + p.amount, 0);
    const successRate = totalPayments > 0 ? (successfulPayments.length / totalPayments) * 100 : 0;

    // Monthly data (last 12 months)
    const monthlyData = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
      const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);

      const monthPayments = successfulPayments.filter(p => {
        const paymentDate = new Date(p.createdAt);
        return paymentDate >= monthStart && paymentDate <= monthEnd;
      });

      monthlyData.push({
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        volume: monthPayments.reduce((sum, p) => sum + p.amount, 0),
        count: monthPayments.length
      });
    }

    // Payment method breakdown
    const paymentMethods = {};
    successfulPayments.forEach(p => {
      const method = p.paymentMethod || 'card';
      paymentMethods[method] = (paymentMethods[method] || 0) + 1;
    });

    // Recent transactions
    const recentTransactions = payments
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 10);

    res.json({
      status: 'success',
      data: {
        overview: {
          totalPayments,
          totalVolume,
          successRate: Math.round(successRate * 100) / 100,
          successfulPayments: successfulPayments.length,
          failedPayments: failedPayments.length,
          pendingPayments: pendingPayments.length
        },
        monthlyData,
        paymentMethods,
        recentTransactions
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get real-time metrics
router.get('/realtime', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    // Get today's data
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayPayments = Array.from(db.data.payments.values())
      .filter(p => {
        const paymentDate = new Date(p.createdAt);
        return p.userId === req.user.userId && 
               paymentDate >= today && 
               paymentDate < tomorrow;
      });

    const todaySuccessful = todayPayments.filter(p => p.status === 'succeeded');
    const todayVolume = todaySuccessful.reduce((sum, p) => sum + p.amount, 0);

    // Get hourly data for today
    const hourlyData = [];
    for (let hour = 0; hour < 24; hour++) {
      const hourStart = new Date(today);
      hourStart.setHours(hour);
      const hourEnd = new Date(today);
      hourEnd.setHours(hour + 1);

      const hourPayments = todaySuccessful.filter(p => {
        const paymentDate = new Date(p.createdAt);
        return paymentDate >= hourStart && paymentDate < hourEnd;
      });

      hourlyData.push({
        hour: hour.toString().padStart(2, '0') + ':00',
        volume: hourPayments.reduce((sum, p) => sum + p.amount, 0),
        count: hourPayments.length
      });
    }

    res.json({
      status: 'success',
      data: {
        today: {
          totalPayments: todayPayments.length,
          successfulPayments: todaySuccessful.length,
          totalVolume: todayVolume,
          successRate: todayPayments.length > 0 ? 
            (todaySuccessful.length / todayPayments.length) * 100 : 0
        },
        hourlyData
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router;