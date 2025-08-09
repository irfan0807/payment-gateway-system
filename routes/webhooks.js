const express = require('express');
const stripe = require('../config/stripe');
const { getDatabase } = require('../config/database');

const router = express.Router();

// Stripe webhook endpoint
router.post('/stripe', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  const db = getDatabase();

  try {
    // Handle the event
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        console.log('Payment succeeded:', paymentIntent.id);
        
        // Update payment status in database
        const payments = Array.from(db.data.payments.values());
        const successfulPayment = payments.find(p => p.stripePaymentIntentId === paymentIntent.id);
        
        if (successfulPayment) {
          db.updatePayment(successfulPayment.id, {
            status: 'succeeded',
            succeededAt: new Date()
          });

          // Create transaction record
          const transaction = {
            id: require('uuid').v4(),
            paymentId: successfulPayment.id,
            stripePaymentIntentId: paymentIntent.id,
            type: 'payment',
            amount: paymentIntent.amount / 100,
            currency: paymentIntent.currency,
            status: 'completed',
            createdAt: new Date()
          };
          
          db.createTransaction(transaction);
        }
        break;

      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        console.log('Payment failed:', failedPayment.id);
        
        const failedPayments = Array.from(db.data.payments.values());
        const payment = failedPayments.find(p => p.stripePaymentIntentId === failedPayment.id);
        
        if (payment) {
          db.updatePayment(payment.id, {
            status: 'failed',
            failedAt: new Date(),
            failureReason: failedPayment.last_payment_error?.message
          });
        }
        break;

      case 'charge.dispute.created':
        const dispute = event.data.object;
        console.log('Dispute created:', dispute.id);
        
        // Handle dispute logic here
        break;

      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({
      status: 'success',
      message: 'Webhook processed successfully'
    });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Webhook processing failed'
    });
  }
});

module.exports = router;