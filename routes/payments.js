const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const stripe = require('../config/stripe');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Create payment intent
router.post('/intent', authenticateToken, [
  body('amount').isInt({ min: 1 }),
  body('currency').isIn(['usd', 'eur', 'gbp', 'cad', 'aud']),
  body('customerId').optional().isUUID(),
  body('description').optional().trim().isLength({ max: 500 })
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

    const { amount, currency, customerId, description, metadata } = req.body;
    const db = getDatabase();

    let stripeCustomerId = null;
    if (customerId) {
      const customer = db.getCustomer(customerId);
      if (customer && customer.userId === req.user.userId) {
        stripeCustomerId = customer.stripeCustomerId;
      }
    }

    // Create payment intent in Stripe
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency,
      customer: stripeCustomerId,
      description,
      metadata: {
        userId: req.user.userId,
        customerId: customerId || '',
        ...metadata
      },
      automatic_payment_methods: {
        enabled: true
      }
    });

    // Store payment in database
    const payment = {
      id: uuidv4(),
      stripePaymentIntentId: paymentIntent.id,
      amount: amount,
      currency,
      status: paymentIntent.status,
      customerId,
      userId: req.user.userId,
      description,
      metadata,
      paymentMethod: 'card', // Default to card, can be updated
      settled: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    db.createPayment(payment);

    res.status(201).json({
      status: 'success',
      message: 'Payment intent created successfully',
      data: {
        paymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        payment
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Confirm payment
router.post('/confirm/:paymentIntentId', authenticateToken, async (req, res) => {
  try {
    const { paymentIntentId } = req.params;
    const { paymentMethodId } = req.body;

    // Confirm payment with Stripe
    const paymentIntent = await stripe.paymentIntents.confirm(paymentIntentId, {
      payment_method: paymentMethodId
    });

    // Update payment status in database
    const db = getDatabase();
    const payments = Array.from(db.data.payments.values());
    const payment = payments.find(p => p.stripePaymentIntentId === paymentIntentId);

    if (payment) {
      db.updatePayment(payment.id, {
        status: paymentIntent.status,
        confirmedAt: new Date()
      });
    }

    res.json({
      status: 'success',
      message: 'Payment confirmed',
      data: {
        paymentIntent: {
          id: paymentIntent.id,
          status: paymentIntent.status,
          amount: paymentIntent.amount,
          currency: paymentIntent.currency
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

// Get payment by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const payment = db.getPayment(req.params.id);

    if (!payment) {
      return res.status(404).json({
        status: 'error',
        message: 'Payment not found'
      });
    }

    // Check if user owns this payment
    if (payment.userId !== req.user.userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    res.json({
      status: 'success',
      data: { payment }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get all payments for user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const userPayments = Array.from(db.data.payments.values())
      .filter(payment => payment.userId === req.user.userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      status: 'success',
      data: { 
        payments: userPayments,
        count: userPayments.length
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Process refund
router.post('/:id/refund', authenticateToken, [
  body('amount').optional().isInt({ min: 1 }),
  body('reason').optional().isIn(['duplicate', 'fraudulent', 'requested_by_customer'])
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
    const payment = db.getPayment(req.params.id);

    if (!payment) {
      return res.status(404).json({
        status: 'error',
        message: 'Payment not found'
      });
    }

    // Check if user owns this payment
    if (payment.userId !== req.user.userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    const { amount, reason } = req.body;

    // Create refund in Stripe
    const refund = await stripe.refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      amount: amount ? Math.round(amount * 100) : undefined,
      reason
    });

    // Update payment status
    db.updatePayment(payment.id, {
      status: 'refunded',
      refundId: refund.id,
      refundedAt: new Date(),
      refundAmount: refund.amount / 100
    });

    res.json({
      status: 'success',
      message: 'Refund processed successfully',
      data: {
        refund: {
          id: refund.id,
          amount: refund.amount / 100,
          status: refund.status,
          reason: refund.reason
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

module.exports = router;