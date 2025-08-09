const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { getDatabase } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Create merchant account
router.post('/register', authenticateToken, [
  body('businessName').trim().isLength({ min: 2 }),
  body('businessType').isIn(['individual', 'company', 'partnership', 'trust']),
  body('businessCategory').trim().isLength({ min: 2 }),
  body('website').optional().isURL(),
  body('businessAddress').isObject(),
  body('bankAccount').isObject()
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
      businessName,
      businessType,
      businessCategory,
      website,
      businessAddress,
      bankAccount,
      documents
    } = req.body;

    const db = getDatabase();

    // Check if merchant already exists for this user
    const existingMerchant = db.getMerchantByUserId(req.user.userId);
    if (existingMerchant) {
      return res.status(400).json({
        status: 'error',
        message: 'Merchant account already exists for this user'
      });
    }

    // Generate API keys
    const keyId = 'rzp_test_' + crypto.randomBytes(12).toString('hex');
    const keySecret = crypto.randomBytes(32).toString('hex');

    const merchant = {
      id: uuidv4(),
      userId: req.user.userId,
      keyId,
      keySecret,
      businessName,
      businessType,
      businessCategory,
      website,
      businessAddress,
      bankAccount,
      documents: documents || [],
      status: 'pending', // pending, active, suspended, rejected
      verificationStatus: 'pending',
      settlementSchedule: 'T+2', // T+1, T+2, T+3, T+7
      commissionRate: 2.0, // 2% default
      createdAt: new Date(),
      updatedAt: new Date()
    };

    db.createMerchant(merchant);

    res.status(201).json({
      status: 'success',
      message: 'Merchant account created successfully',
      data: {
        merchant: {
          id: merchant.id,
          keyId: merchant.keyId,
          businessName: merchant.businessName,
          status: merchant.status,
          verificationStatus: merchant.verificationStatus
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

// Get merchant details
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    // Don't expose key secret
    const { keySecret, ...merchantData } = merchant;

    res.json({
      status: 'success',
      data: { merchant: merchantData }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Update merchant profile
router.put('/profile', authenticateToken, [
  body('businessName').optional().trim().isLength({ min: 2 }),
  body('website').optional().isURL(),
  body('businessAddress').optional().isObject(),
  body('bankAccount').optional().isObject()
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

    const updatedMerchant = db.updateMerchant(merchant.id, req.body);

    res.json({
      status: 'success',
      message: 'Merchant profile updated successfully',
      data: { merchant: updatedMerchant }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Generate new API keys
router.post('/regenerate-keys', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    // Generate new API keys
    const keyId = 'rzp_test_' + crypto.randomBytes(12).toString('hex');
    const keySecret = crypto.randomBytes(32).toString('hex');

    const updatedMerchant = db.updateMerchant(merchant.id, {
      keyId,
      keySecret
    });

    res.json({
      status: 'success',
      message: 'API keys regenerated successfully',
      data: {
        keyId: updatedMerchant.keyId,
        keySecret: updatedMerchant.keySecret
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Upload documents for verification
router.post('/documents', authenticateToken, [
  body('documentType').isIn(['pan', 'gst', 'incorporation', 'bank_statement']),
  body('documentUrl').isURL()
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

    const { documentType, documentUrl } = req.body;
    const db = getDatabase();
    const merchant = db.getMerchantByUserId(req.user.userId);

    if (!merchant) {
      return res.status(404).json({
        status: 'error',
        message: 'Merchant account not found'
      });
    }

    const document = {
      id: uuidv4(),
      type: documentType,
      url: documentUrl,
      status: 'pending', // pending, approved, rejected
      uploadedAt: new Date()
    };

    const updatedDocuments = [...(merchant.documents || []), document];
    const updatedMerchant = db.updateMerchant(merchant.id, {
      documents: updatedDocuments
    });

    res.json({
      status: 'success',
      message: 'Document uploaded successfully',
      data: { document }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

module.exports = router;