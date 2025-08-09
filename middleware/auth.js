const jwt = require('jsonwebtoken');
const { getDatabase } = require('../config/database');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Access token required'
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        status: 'error',
        message: 'Invalid or expired token'
      });
    }

    // Verify user still exists
    const db = getDatabase();
    const existingUser = db.getUser(user.userId);
    
    if (!existingUser) {
      return res.status(403).json({
        status: 'error',
        message: 'User not found'
      });
    }

    req.user = user;
    next();
  });
};

module.exports = { authenticateToken };