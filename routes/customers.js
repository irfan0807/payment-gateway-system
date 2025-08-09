const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const stripe = require('../config/stripe');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Create customer
router.post('/', authenticateToken, [
  body('name').trim().isLength({ min: 2 }),
  body('email').isEmail().normalizeEmail(),
  body('phone').optional().isMobilePhone()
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

    const { name, email, phone, address } = req.body;
    const db = getDatabase();

    // Create customer in Stripe
    const stripeCustomer = await stripe.customers.create({
      name,
      email,
      phone,
      address
    });

    // Store customer in database
    const customer = {
      id: uuidv4(),
      stripeCustomerId: stripeCustomer.id,
      name,
      email,
      phone,
      address,
      userId: req.user.userId,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    db.createCustomer(customer);

    res.status(201).json({
      status: 'success',
      message: 'Customer created successfully',
      data: { customer }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Get customer by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const customer = db.getCustomer(req.params.id);

    if (!customer) {
      return res.status(404).json({
        status: 'error',
        message: 'Customer not found'
      });
    }

    // Check if user owns this customer
    if (customer.userId !== req.user.userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    res.json({
      status: 'success',
      data: { customer }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Update customer
router.put('/:id', authenticateToken, [
  body('name').optional().trim().isLength({ min: 2 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().isMobilePhone()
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
    const customer = db.getCustomer(req.params.id);

    if (!customer) {
      return res.status(404).json({
        status: 'error',
        message: 'Customer not found'
      });
    }

    // Check if user owns this customer
    if (customer.userId !== req.user.userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    // Update customer in Stripe
    await stripe.customers.update(customer.stripeCustomerId, req.body);

    // Update customer in database
    const updatedCustomer = db.updateCustomer(req.params.id, req.body);

    res.json({
      status: 'success',
      message: 'Customer updated successfully',
      data: { customer: updatedCustomer }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router;