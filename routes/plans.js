const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Create subscription plan
router.post('/', authenticateToken, [
  body('name').trim().isLength({ min: 2 }),
  body('amount').isFloat({ min: 0 }),
  body('currency').isIn(['usd', 'inr', 'eur', 'gbp']),
  body('interval').isIn(['daily', 'weekly', 'monthly', 'yearly']),
  body('intervalCount').isInt({ min: 1 })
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

    const {
      name,
      description,
      amount,
      currency,
      interval,
      intervalCount,
      trialPeriodDays,
      metadata
    } = req.body;

    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const plan = {
      id: uuidv4(),
      merchantId: merchant.id,
      name,
      description,
      amount,
      currency,
      interval,
      intervalCount,
      trialPeriodDays: trialPeriodDays || 0,
      metadata: metadata || {},
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    db.createPlan(plan);

    res.status(201).json({
      status: 'success',
      message: 'Subscription plan created successfully',
      data: { plan }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get all plans for merchant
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

    const plans = Array.from(db.data.plans.values())
      .filter(plan => plan.merchantId === merchant.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      status: 'success',
      data: { plans }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get plan by ID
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

    const plan = db.getPlan(req.params.id);

    if (!plan || plan.merchantId !== merchant.id) {
      return res.status(404).json({
        status: 'error',
        message: 'Plan not found'
      });
    }

    // Get subscription count for this plan
    const subscriptions = Array.from(db.data.subscriptions.values())
      .filter(sub => sub.planId === plan.id);

    const activeSubscriptions = subscriptions.filter(sub => sub.status === 'active');

    res.json({
      status: 'success',
      data: {
        plan,
        stats: {
          totalSubscriptions: subscriptions.length,
          activeSubscriptions: activeSubscriptions.length,
          monthlyRevenue: activeSubscriptions.length * plan.amount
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

// Update plan
router.put('/:id', authenticateToken, [
  body('name').optional().trim().isLength({ min: 2 }),
  body('description').optional().trim(),
  body('trialPeriodDays').optional().isInt({ min: 0 })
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

    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const plan = db.getPlan(req.params.id);

    if (!plan || plan.merchantId !== merchant.id) {
      return res.status(404).json({
        status: 'error',
        message: 'Plan not found'
      });
    }

    const updatedPlan = db.updatePlan(plan.id, req.body);

    res.json({
      status: 'success',
      message: 'Plan updated successfully',
      data: { plan: updatedPlan }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router;