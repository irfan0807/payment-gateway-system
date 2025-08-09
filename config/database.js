const fs = require('fs');
const path = require('path');

// Simple in-memory database for demo purposes
// In production, use a real database like PostgreSQL, MongoDB, etc.
class Database {
  constructor() {
    this.data = {
      customers: new Map(),
      payments: new Map(),
      transactions: new Map(),
      users: new Map(),
      merchants: new Map(),
      settlements: new Map(),
      plans: new Map(),
      subscriptions: new Map(),
      paymentMethods: new Map(),
      refunds: new Map(),
      disputes: new Map()
    };
    this.dataFile = path.join(__dirname, '../data/database.json');
    this.loadData();
  }

  loadData() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const jsonData = fs.readFileSync(this.dataFile, 'utf8');
        const data = JSON.parse(jsonData);
        
        // Convert arrays back to Maps
        Object.keys(data).forEach(key => {
          if (Array.isArray(data[key])) {
            this.data[key] = new Map(data[key]);
          }
        });
      }
    } catch (error) {
      console.error('Error loading database:', error);
    }
  }

  saveData() {
    try {
      const dataDir = path.dirname(this.dataFile);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      // Convert Maps to arrays for JSON serialization
      const dataToSave = {};
      Object.keys(this.data).forEach(key => {
        if (this.data[key] instanceof Map) {
          dataToSave[key] = Array.from(this.data[key].entries());
        } else {
          dataToSave[key] = this.data[key];
        }
      });

      fs.writeFileSync(this.dataFile, JSON.stringify(dataToSave, null, 2));
    } catch (error) {
      console.error('Error saving database:', error);
    }
  }

  // Customer operations
  createCustomer(customer) {
    this.data.customers.set(customer.id, customer);
    this.saveData();
    return customer;
  }

  getCustomer(id) {
    return this.data.customers.get(id);
  }

  updateCustomer(id, updates) {
    const customer = this.data.customers.get(id);
    if (customer) {
      const updated = { ...customer, ...updates, updatedAt: new Date() };
      this.data.customers.set(id, updated);
      this.saveData();
      return updated;
    }
    return null;
  }

  // Payment operations
  createPayment(payment) {
    this.data.payments.set(payment.id, payment);
    this.saveData();
    return payment;
  }

  getPayment(id) {
    return this.data.payments.get(id);
  }

  updatePayment(id, updates) {
    const payment = this.data.payments.get(id);
    if (payment) {
      const updated = { ...payment, ...updates, updatedAt: new Date() };
      this.data.payments.set(id, updated);
      this.saveData();
      return updated;
    }
    return null;
  }

  updateSettlement(id, updates) {
    const settlement = this.data.settlements.get(id);
    if (settlement) {
      const updated = { ...settlement, ...updates, updatedAt: new Date() };
      this.data.settlements.set(id, updated);
      this.saveData();
      return updated;
    }
    return null;
  }

  updatePlan(id, updates) {
    const plan = this.data.plans.get(id);
    if (plan) {
      const updated = { ...plan, ...updates, updatedAt: new Date() };
      this.data.plans.set(id, updated);
      this.saveData();
      return updated;
    }
    return null;
  }

  updateSubscription(id, updates) {
    const subscription = this.data.subscriptions.get(id);
    if (subscription) {
      const updated = { ...subscription, ...updates, updatedAt: new Date() };
      this.data.subscriptions.set(id, updated);
      this.saveData();
      return updated;
    }
    return null;
  }

  getPaymentsByCustomer(customerId) {
    return Array.from(this.data.payments.values())
      .filter(payment => payment.customerId === customerId);
  }

  // Transaction operations
  createTransaction(transaction) {
    this.data.transactions.set(transaction.id, transaction);
    this.saveData();
    return transaction;
  }

  getTransaction(id) {
    return this.data.transactions.get(id);
  }

  // User operations
  createUser(user) {
    this.data.users.set(user.id, user);
    this.saveData();
    return user;
  }

  getUserByEmail(email) {
    return Array.from(this.data.users.values())
      .find(user => user.email === email);
  }

  getUser(id) {
    return this.data.users.get(id);
  }

  // Merchant operations
  createMerchant(merchant) {
    this.data.merchants.set(merchant.id, merchant);
    this.saveData();
    return merchant;
  }

  getMerchant(id) {
    return this.data.merchants.get(id);
  }

  getMerchantByUserId(userId) {
    return Array.from(this.data.merchants.values())
      .find(merchant => merchant.userId === userId);
  }

  updateMerchant(id, updates) {
    const merchant = this.data.merchants.get(id);
    if (merchant) {
      const updated = { ...merchant, ...updates, updatedAt: new Date() };
      this.data.merchants.set(id, updated);
      this.saveData();
      return updated;
    }
    return null;
  }

  // Settlement operations
  createSettlement(settlement) {
    this.data.settlements.set(settlement.id, settlement);
    this.saveData();
    return settlement;
  }

  getSettlement(id) {
    return this.data.settlements.get(id);
  }

  getSettlementsByMerchant(merchantId) {
    return Array.from(this.data.settlements.values())
      .filter(settlement => settlement.merchantId === merchantId);
  }

  // Plan operations
  createPlan(plan) {
    this.data.plans.set(plan.id, plan);
    this.saveData();
    return plan;
  }

  getPlan(id) {
    return this.data.plans.get(id);
  }

  getAllPlans() {
    return Array.from(this.data.plans.values());
  }

  // Subscription operations
  createSubscription(subscription) {
    this.data.subscriptions.set(subscription.id, subscription);
    this.saveData();
    return subscription;
  }

  getSubscription(id) {
    return this.data.subscriptions.get(id);
  }

  getSubscriptionsByCustomer(customerId) {
    return Array.from(this.data.subscriptions.values())
      .filter(sub => sub.customerId === customerId);
  }

  // Payment method operations
  createPaymentMethod(paymentMethod) {
    this.data.paymentMethods.set(paymentMethod.id, paymentMethod);
    this.saveData();
    return paymentMethod;
  }

  getPaymentMethod(id) {
    return this.data.paymentMethods.get(id);
  }

  getPaymentMethodsByCustomer(customerId) {
    return Array.from(this.data.paymentMethods.values())
      .filter(pm => pm.customerId === customerId);
  }

  // Refund operations
  createRefund(refund) {
    this.data.refunds.set(refund.id, refund);
    this.saveData();
    return refund;
  }

  getRefund(id) {
    return this.data.refunds.get(id);
  }

  // Dispute operations
  createDispute(dispute) {
    this.data.disputes.set(dispute.id, dispute);
    this.saveData();
    return dispute;
  }

  getDispute(id) {
    return this.data.disputes.get(id);
  }
}

let db = null;

const initializeDatabase = () => {
  if (!db) {
    db = new Database();
    console.log('📊 Database initialized');
  }
  return db;
};

const getDatabase = () => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

module.exports = {
  initializeDatabase,
  getDatabase
};