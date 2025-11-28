const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    console.log('🔍 [AUTH DEBUG] Auth header:', authHeader);
    console.log('🔍 [AUTH DEBUG] Token exists:', !!token);

    if (!token) {
      console.log('❌ [AUTH DEBUG] No token provided');
      return res.status(401).json({ message: 'Access token required' });
    }

    // Try different possible token structures
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      console.log('🔍 [AUTH DEBUG] Token decoded successfully:', decoded);
    } catch (jwtError) {
      console.log('❌ [AUTH DEBUG] JWT verification failed:', jwtError.message);
      return res.status(403).json({ message: 'Invalid or expired token' });
    }

    // Handle different token payload structures
    const userId = decoded.userId || decoded.id || decoded._id;
    console.log('🔍 [AUTH DEBUG] Extracted user ID:', userId);

    if (!userId) {
      console.log('❌ [AUTH DEBUG] No user ID found in token');
      return res.status(401).json({ message: 'Invalid token structure' });
    }

    let user = await User.findById(userId).select('-password');
    
    if (!user) {
      console.log('❌ [AUTH DEBUG] User not found in database for ID:', userId);
      return res.status(401).json({ message: 'User not found' });
    }

    // Ensure subscription expiry is enforced immediately
    if (user && user.subscriptionStatus === 'active' && user.subscriptionExpiryDate) {
      const now = Date.now();
      const expiry = new Date(user.subscriptionExpiryDate).getTime();
      if (!Number.isFinite(expiry) || expiry <= now) {
        // mark expired in DB and reflect in the in-memory user
        try {
          await User.findByIdAndUpdate(user._id, { subscriptionStatus: 'expired' });
          user.subscriptionStatus = 'expired';
          console.log('⚠️ [AUTH] Subscription expired — updated user record to expired');
        } catch (updErr) {
          console.error('❌ [AUTH] Failed to update expired subscription status:', updErr);
        }
      }
    }

    console.log('✅ [AUTH DEBUG] User authenticated:', user._id, user.role, 'subscriptionStatus=', user.subscriptionStatus);
    // attach the user to the request
    req.user = user;
    next();
  } catch (error) {
    console.error('❌ [AUTH DEBUG] Authentication error:', error);
    return res.status(403).json({ message: 'Authentication failed' });
  }
};

const requireSubscription = (req, res, next) => {
  // Block users who haven't verified their email — platform access requires a verified email
  if (req.user && !req.user.emailVerified) {
    return res.status(403).json({ message: 'Email address must be verified to access this feature', emailVerified: false });
  }
  // If user doesn't have an active flag, deny
  if (req.user.subscriptionStatus !== 'active') {
    return res.status(403).json({ 
      message: 'Active subscription required to access this feature',
      subscriptionStatus: req.user.subscriptionStatus 
    });
  }

  // Also check expiry date to enforce expiration immediately
  if (req.user.subscriptionExpiryDate) {
    const expiry = new Date(req.user.subscriptionExpiryDate).getTime();
    const now = Date.now();
    if (!Number.isFinite(expiry) || expiry <= now) {
      // Defensive: update DB and reflect expired state
      User.findByIdAndUpdate(req.user._id, { subscriptionStatus: 'expired' }).catch((err) => {
        console.error('❌ [SUBSCRIPTION] Failed to mark user subscription expired in DB:', err);
      });

      return res.status(403).json({
        message: 'Subscription expired. Please renew to continue.',
        subscriptionStatus: 'expired'
      });
    }
  }

  next();
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };
};

const requireEmailVerified = (req, res, next) => {
  if (!req.user || !req.user.emailVerified) {
    return res.status(403).json({ message: 'Email address must be verified to access this resource', emailVerified: false });
  }
  next();
};

module.exports = {
  authenticateToken,
  requireSubscription,
  requireRole,
  requireEmailVerified
};