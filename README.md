# Razorpay-like Payment Gateway System

A comprehensive payment gateway system similar to Razorpay, built with Node.js and Express.js. This system provides complete payment processing, merchant onboarding, settlement management, subscription billing, and analytics dashboard.

## Features

### Core Payment Features
- 🔐 **Secure Authentication**: JWT-based user authentication and authorization
- 💳 **Payment Processing**: Complete payment flow with multiple payment methods
- 👥 **Customer Management**: Create and manage customer profiles
- 📊 **Transaction Tracking**: Detailed payment and transaction history
- 🔄 **Webhook Handling**: Real-time payment status updates
- 💰 **Refund Processing**: Support for full and partial refunds
- 🛡️ **Security**: Rate limiting, input validation, and secure headers
- 📝 **Logging**: Comprehensive request/response logging

### Advanced Features (Razorpay-like)
- 🏢 **Merchant Onboarding**: Complete merchant registration and verification
- 🔑 **API Key Management**: Generate and manage API keys for merchants
- 💼 **Settlement Management**: Automated daily settlements with T+1, T+2, T+3 options
- ⚡ **Instant Settlements**: Premium instant settlement feature
- 📈 **Analytics Dashboard**: Real-time and historical analytics
- 🔄 **Subscription Billing**: Recurring payment plans and subscriptions
- 📋 **Plan Management**: Create and manage subscription plans
- 🎯 **Multi-tenant Architecture**: Support for multiple merchants
- 📊 **Business Intelligence**: Revenue tracking and payment insights
- 🔔 **Automated Notifications**: Email notifications for important events

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login

### Merchant Management
- `POST /api/merchants/register` - Register merchant account
- `GET /api/merchants/profile` - Get merchant profile
- `PUT /api/merchants/profile` - Update merchant profile
- `POST /api/merchants/regenerate-keys` - Generate new API keys
- `POST /api/merchants/documents` - Upload verification documents

### Customers
- `POST /api/customers` - Create customer
- `GET /api/customers/:id` - Get customer details
- `PUT /api/customers/:id` - Update customer

### Payments
- `POST /api/payments/intent` - Create payment intent
- `POST /api/payments/confirm/:paymentIntentId` - Confirm payment
- `GET /api/payments` - Get all user payments
- `GET /api/payments/:id` - Get payment details
- `POST /api/payments/:id/refund` - Process refund

### Settlements
- `GET /api/settlements` - Get settlement history
- `GET /api/settlements/:id` - Get settlement details
- `POST /api/settlements/instant` - Request instant settlement

### Dashboard & Analytics
- `GET /api/dashboard/analytics` - Get comprehensive analytics
- `GET /api/dashboard/realtime` - Get real-time metrics

### Subscription Management
- `POST /api/plans` - Create subscription plan
- `GET /api/plans` - Get all plans
- `GET /api/plans/:id` - Get plan details
- `PUT /api/plans/:id` - Update plan
- `POST /api/subscriptions` - Create subscription
- `GET /api/subscriptions` - Get all subscriptions
- `GET /api/subscriptions/:id` - Get subscription details
- `POST /api/subscriptions/:id/cancel` - Cancel subscription

### Webhooks
- `POST /api/webhooks/stripe` - Stripe webhook endpoint

## Quick Start

1. **Install dependencies:**
   \`\`\`bash
   npm install
   \`\`\`

2. **Set up environment variables:**
   Copy `.env.example` to `.env` and fill in your Stripe keys and other configuration.

3. **Start the development server:**
   \`\`\`bash
   npm run dev
   \`\`\`

4. **Health check:**
   Visit `http://localhost:3000/health` to verify the server is running.

## Configuration

### Required Environment Variables

- `STRIPE_SECRET_KEY`: Your Stripe secret key
- `STRIPE_WEBHOOK_SECRET`: Your Stripe webhook signing secret
- `JWT_SECRET`: Secret for JWT token signing

### Optional Environment Variables

- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment mode (development/production)
- `FRONTEND_URL`: Frontend URL for CORS configuration

## Merchant Features

### Onboarding Process
1. **Registration**: Merchants register with business details
2. **Verification**: Upload required documents (PAN, GST, etc.)
3. **API Keys**: Receive test and live API keys
4. **Integration**: Start accepting payments

### Settlement Options
- **T+1**: Next day settlement
- **T+2**: Two-day settlement (default)
- **T+3**: Three-day settlement
- **T+7**: Weekly settlement
- **Instant**: Premium instant settlement (0.25% extra fee)

### Analytics & Reporting
- Real-time payment tracking
- Monthly revenue reports
- Payment method breakdown
- Success rate monitoring
- Customer analytics

## Security Features

- **Rate Limiting**: 100 requests per 15 minutes per IP
- **Input Validation**: Comprehensive request validation using express-validator
- **Secure Headers**: Helmet.js for security headers
- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcryptjs with salt rounds
- **CORS Configuration**: Configurable cross-origin requests
- **API Key Authentication**: Secure merchant API key validation
- **Webhook Signature Verification**: Prevent malicious webhook requests

## Automated Services

### Cron Jobs
- **Daily Settlements**: Automatic settlement processing at 2 AM
- **Subscription Billing**: Hourly subscription payment processing
- **Data Cleanup**: Daily cleanup of expired data at 3 AM

### Background Tasks
- Email notifications for important events
- Automatic retry for failed payments
- Settlement status updates
- Subscription lifecycle management

## Database Schema

The system uses an in-memory database with file persistence for demo purposes. In production, replace with PostgreSQL or MongoDB.

### Core Entities
- **Users**: System users (merchants)
- **Merchants**: Business accounts with API keys
- **Customers**: End customers making payments
- **Payments**: Individual payment transactions
- **Settlements**: Batch settlement records
- **Plans**: Subscription plan definitions
- **Subscriptions**: Active recurring subscriptions
- **Transactions**: Detailed transaction logs

## Error Handling

Comprehensive error handling with:
- Stripe-specific error responses
- Validation error formatting
- JWT error handling
- Global error handler with development stack traces
- Merchant-specific error tracking

## Logging

Uses Morgan for HTTP request logging with combined format including:
- Request method and URL
- Response status and size
- Response time
- User agent and referrer
- Merchant identification
- Payment tracking

## Integration Examples

### Frontend Integration
```javascript
// Initialize payment
const response = await fetch('/api/payments/intent', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    amount: 1000,
    currency: 'usd',
    customerId: 'customer-id'
  })
});
```

### Webhook Handling
```javascript
// Handle payment success
app.post('/webhook', (req, res) => {
  const event = req.body;
  
  if (event.type === 'payment.succeeded') {
    // Update order status
    // Send confirmation email
    // Update inventory
  }
});
```

## Development

- Use `npm run dev` for development with auto-restart
- Check `http://localhost:3000/health` for server status
- All routes are prefixed with `/api`
- Cron jobs run automatically in development mode

## Production Deployment

1. Set `NODE_ENV=production`
2. Use a real database instead of the file-based system
3. Set up proper SSL/HTTPS
4. Configure environment-specific CORS settings
5. Set up proper monitoring and logging
6. Use PM2 or similar for process management
7. Configure email service for notifications
8. Set up database backups
9. Configure load balancing for high availability
10. Set up monitoring and alerting

## API Response Format

All API responses follow a consistent format:

\`\`\`json
{
  "status": "success|error",
  "message": "Human readable message",
  "data": { ... }
}
\`\`\`

## Merchant Dashboard Features

- **Overview**: Key metrics and recent transactions
- **Payments**: Detailed payment history and filters
- **Customers**: Customer management and insights
- **Settlements**: Settlement history and instant settlement
- **Subscriptions**: Recurring payment management
- **Analytics**: Revenue trends and payment insights
- **API Keys**: Key management and regeneration
- **Settings**: Business profile and preferences

## Testing

Use tools like Postman or curl to test the API endpoints. Ensure you include the Authorization header with Bearer token for protected routes.

Example:
\`\`\`bash
Authorization: Bearer your_jwt_token_here#   p a y m e n t - g a t e w a y - s y s t e m 
 
 
