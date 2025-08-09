const errorHandler = (error, req, res, next) => {
  console.error('Error:', error);

  // Stripe errors
  if (error.type && error.type.startsWith('Stripe')) {
    return res.status(400).json({
      status: 'error',
      message: error.message,
      type: 'stripe_error',
      code: error.code
    });
  }

  // Validation errors
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      errors: error.errors
    });
  }

  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid token'
    });
  }

  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({
      status: 'error',
      message: 'Token expired'
    });
  }

  // Default server error
  res.status(error.status || 500).json({
    status: 'error',
    message: error.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
  });
};

module.exports = { errorHandler };