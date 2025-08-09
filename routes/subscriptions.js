const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Create subscription
router.post('/', authenticateToken, [
  body('planId').isUUID(),
  body('customerId').isUUID(),
  body('startDate').optional().isISO8601()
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

    const { planId, customerId, startDate, metadata } = req.body;
    const db = getDatabase();

    // Verify plan exists and belongs to merchant
    const merchant = db.getMerchantByUserId(req.user.userId);
    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const plan = db.getPlan(planId);
    if (!plan || plan.merchantId !== merchant.id) {
      return res.status(404).json({
        status: 'error',
        message: 'Plan not found'
      });
    }

    // Verify customer exists
    const customer = db.getCustomer(customerId);
    if (!customer || customer.userId !== req.user.userId) {
      return res.status(404).json({
        status: 'error',
        message: 'Customer not found'
      });
    }

    const subscriptionStartDate = startDate ? new Date(startDate) : new Date();
    
    // Calculate next billing date
    const nextBillingDate = new Date(subscriptionStartDate);
    switch (plan.interval) {
      case 'daily':
        nextBillingDate.setDate(nextBillingDate.getDate() + plan.intervalCount);
        break;
      case 'weekly':
        nextBillingDate.setDate(nextBillingDate.getDate() + (plan.intervalCount * 7));
        break;
      case 'monthly':
        nextBillingDate.setMonth(nextBillingDate.getMonth() + plan.intervalCount);
        break;
      case 'yearly':
        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + plan.intervalCount);
        break;
    }

    // Calculate trial end date if applicable
    let trialEndDate = null;
    if (plan.trialPeriodDays > 0) {
      trialEndDate = new Date(subscriptionStartDate);
      trialEndDate.setDate(trialEndDate.getDate() + plan.trialPeriodDays);
    }

    const subscription = {
      id: uuidv4(),
      planId,
      customerId,
      merchantId: merchant.id,
      status: trialEndDate ? 'trialing' : 'active',
      startDate: subscriptionStartDate,
      trialEndDate,
      nextBillingDate: trialEndDate || nextBillingDate,
      currentPeriodStart: subscriptionStartDate,
      currentPeriodEnd: trialEndDate || nextBillingDate,
      metadata: metadata || {},
      createdAt: new Date(),
      updatedAt: new Date()
    };

    db.createSubscription(subscription);

    res.status(201).json({
      status: 'success',
      message: 'Subscription created successfully',
      data: { subscription }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get all subscriptions for merchant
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

    const subscriptions = Array.from(db.data.subscriptions.values())
      .filter(sub => sub.merchantId === merchant.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Enrich with plan and customer data
    const enrichedSubscriptions = subscriptions.map(sub => {
      const plan = db.getPlan(sub.planId);
      const customer = db.getCustomer(sub.customerId);
      return {
        ...sub,
        plan: plan ? { name: plan.name, amount: plan.amount, currency: plan.currency } : null,
        customer: customer ? { name: customer.name, email: customer.email } : null
      };
    });

    res.json({
      status: 'success',
      data: { subscriptions: enrichedSubscriptions }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get subscription by ID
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

    const subscription = db.getSubscription(req.params.id);

    if (!subscription || subscription.merchantId !== merchant.id) {
      return res.status(404).json({
        status: 'error',
        message: 'Subscription not found'
      });
    }

    // Get related data
    const plan = db.getPlan(subscription.planId);
    const customer = db.getCustomer(subscription.customerId);

    // Get payment history for this subscription
    const payments = Array.from(db.data.payments.values())
      .filter(p => p.subscriptionId === subscription.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      status: 'success',
      data: {
        subscription,
        plan,
        customer,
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

// Cancel subscription
router.post('/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const subscription = db.getSubscription(req.params.id);

    if (!subscription || subscription.merchantId !== merchant.id) {
      return res.status(404).json({
        status: 'error',
        message: 'Subscription not found'
      });
    }

    if (subscription.status === 'canceled') {
      return res.status(400).json({
        status: 'error',
        message: 'Subscription is already canceled'
      });
    }

    const updatedSubscription = db.updateSubscription(subscription.id, {
      status: 'canceled',
      canceledAt: new Date(),
      endDate: new Date()
    });

    res.json({
      status: 'success',
      message: 'Subscription canceled successfully',
      data: { subscription: updatedSubscription }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router;