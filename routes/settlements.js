const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get settlement history
router.get('/', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const settlements = db.getSettlementsByMerchant(merchant.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Calculate summary
    const totalSettled = settlements
      .filter(s => s.status === 'settled')
      .reduce((sum, s) => sum + s.amount, 0);

    const pendingAmount = settlements
      .filter(s => s.status === 'pending')
      .reduce((sum, s) => sum + s.amount, 0);

    res.json({
      status: 'success',
      data: {
        settlements,
        summary: {
          totalSettled,
          pendingAmount,
          count: settlements.length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get settlement details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const settlement = db.getSettlement(req.params.id);

    if (!settlement || settlement.merchantId !== merchant.id) {
      return res.status(404).json({
        status: 'error',
        message: 'Settlement not found'
      });
    }

    // Get related payments
    const payments = Array.from(db.data.payments.values())
      .filter(p => settlement.paymentIds.includes(p.id));

    res.json({
      status: 'success',
      data: {
        settlement,
        payments
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Request instant settlement (premium feature)
router.post('/instant', authenticateToken, [
  body('amount').isFloat({ min: 1 }),
  body('paymentIds').isArray({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { amount, paymentIds } = req.body;
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    // Verify payments belong to merchant and are settled
    const payments = paymentIds.map(id => db.getPayment(id))
      .filter(p => p && p.userId === req.user.userId && p.status === 'succeeded');

    if (payments.length !== paymentIds.length) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid payment IDs or payments not eligible for settlement'
      });
    }

    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    if (Math.abs(totalAmount - amount) > 0.01) {
      return res.status(400).json({
        status: 'error',
        message: 'Amount mismatch with selected payments'
      });
    }

    // Calculate fees (instant settlement fee: 0.25% extra)
    const platformFee = amount * (merchant.commissionRate / 100);
    const instantFee = amount * 0.0025; // 0.25%
    const netAmount = amount - platformFee - instantFee;

    const settlement = {
      id: uuidv4(),
      merchantId: merchant.id,
      paymentIds,
      amount,
      platformFee,
      instantFee,
      netAmount,
      type: 'instant',
      status: 'processing', // processing, settled, failed
      scheduledAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    db.createSettlement(settlement);

    // In real implementation, trigger instant settlement process
    setTimeout(() => {
      db.updateSettlement(settlement.id, {
        status: 'settled',
        settledAt: new Date()
      });
    }, 5000); // Simulate 5 second processing

    res.json({
      status: 'success',
      message: 'Instant settlement initiated',
      data: { settlement }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router;