const cron = require('node-cron');
const { getDatabase } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

// Settlement processing job - runs every day at 2 AM
const processSettlements = () => {
  cron.schedule('0 2 * * *', () => {
    console.log('Processing daily settlements...');
    
    const db = getDatabase();
    const merchants = Array.from(db.data.merchants.values());

    merchants.forEach(merchant => {
      if (merchant.status !== 'active') return;

      // Get successful payments from the settlement period
      const cutoffDate = new Date();
      const settlementDays = parseInt(merchant.settlementSchedule.replace('T+', ''));
      cutoffDate.setDate(cutoffDate.getDate() - settlementDays);

      const eligiblePayments = Array.from(db.data.payments.values())
        .filter(payment => 
          payment.userId === merchant.userId &&
          payment.status === 'succeeded' &&
          new Date(payment.createdAt) <= cutoffDate &&
          !payment.settled
        );

      if (eligiblePayments.length === 0) return;

      const totalAmount = eligiblePayments.reduce((sum, p) => sum + p.amount, 0);
      const platformFee = totalAmount * (merchant.commissionRate / 100);
      const netAmount = totalAmount - platformFee;

      // Create settlement
      const settlement = {
        id: uuidv4(),
        merchantId: merchant.id,
        paymentIds: eligiblePayments.map(p => p.id),
        amount: totalAmount,
        platformFee,
        netAmount,
        type: 'automatic',
        status: 'processing',
        scheduledAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      db.createSettlement(settlement);

      // Mark payments as settled
      eligiblePayments.forEach(payment => {
        db.updatePayment(payment.id, { settled: true });
      });

      // Simulate settlement processing (in real app, integrate with bank APIs)
      setTimeout(() => {
        db.updateSettlement(settlement.id, {
          status: 'settled',
          settledAt: new Date()
        });
        console.log(`Settlement ${settlement.id} processed for merchant ${merchant.businessName}`);
      }, Math.random() * 10000); // Random delay up to 10 seconds
    });
  });
};

// Subscription billing job - runs every hour
const processSubscriptionBilling = () => {
  cron.schedule('0 * * * *', () => {
    console.log('Processing subscription billing...');
    
    const db = getDatabase();
    const now = new Date();

    const activeSubscriptions = Array.from(db.data.subscriptions.values())
      .filter(sub => 
        (sub.status === 'active' || sub.status === 'trialing') &&
        new Date(sub.nextBillingDate) <= now
      );

    activeSubscriptions.forEach(subscription => {
      const plan = db.getPlan(subscription.planId);
      const customer = db.getCustomer(subscription.customerId);

      if (!plan || !customer) return;

      // Create payment for subscription
      const payment = {
        id: uuidv4(),
        subscriptionId: subscription.id,
        customerId: customer.id,
        userId: customer.userId,
        amount: plan.amount,
        currency: plan.currency,
        status: 'processing',
        description: `Subscription payment for ${plan.name}`,
        paymentMethod: 'subscription',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      db.createPayment(payment);

      // Calculate next billing date
      const nextBillingDate = new Date(subscription.nextBillingDate);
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

      // Update subscription
      db.updateSubscription(subscription.id, {
        status: 'active', // Move from trialing to active if applicable
        nextBillingDate,
        currentPeriodStart: new Date(subscription.nextBillingDate),
        currentPeriodEnd: nextBillingDate
      });

      // Simulate payment processing
      setTimeout(() => {
        const success = Math.random() > 0.1; // 90% success rate
        db.updatePayment(payment.id, {
          status: success ? 'succeeded' : 'failed',
          processedAt: new Date()
        });

        if (!success) {
          // Handle failed payment - could retry, suspend subscription, etc.
          db.updateSubscription(subscription.id, {
            status: 'past_due'
          });
        }
      }, Math.random() * 5000);
    });
  });
};

// Cleanup job - runs daily at 3 AM
const cleanupExpiredData = () => {
  cron.schedule('0 3 * * *', () => {
    console.log('Running cleanup job...');
    
    const db = getDatabase();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Clean up failed payments older than 30 days
    const paymentsToClean = Array.from(db.data.payments.entries())
      .filter(([id, payment]) => 
        payment.status === 'failed' && 
        new Date(payment.createdAt) < thirtyDaysAgo
      );

    paymentsToClean.forEach(([id]) => {
      db.data.payments.delete(id);
    });

    if (paymentsToClean.length > 0) {
      db.saveData();
      console.log(`Cleaned up ${paymentsToClean.length} expired failed payments`);
    }
  });
};

const startCronJobs = () => {
  console.log('Starting cron jobs...');
  processSettlements();
  processSubscriptionBilling();
  cleanupExpiredData();
};

module.exports = { startCronJobs };