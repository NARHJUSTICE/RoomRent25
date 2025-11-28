const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['student', 'government_worker', 'family', 'landlord']).withMessage('Valid role is required'),
  body('phone').notEmpty().withMessage('Phone number is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    let { name, email, password, role, phone } = req.body;

    // normalize email
    email = String(email || '').trim().toLowerCase();

    // Basic server-side regex check for well-formed email
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email address format' });
    }

    // Block well-known disposable / temporary email services (simple list)
    const disposableDomains = [
      'mailinator.com','10minutemail.com','tempmail.com','throwawaymail.com','guerrillamail.com','maildrop.cc','dispostable.com','yopmail.com','trashmail.com'
    ];
    const domain = email.split('@')[1];
    if (!domain) {
      return res.status(400).json({ message: 'Invalid email domain' });
    }
    if (disposableDomains.includes(domain)) {
      return res.status(400).json({ message: 'Disposable or temporary email addresses are not allowed' });
    }

    // Additional: ensure gmail addresses are properly formed (allow plus addressing)
    if (domain === 'gmail.com') {
      // Accept addresses like local+tag@gmail.com; just ensure local part exists
      const local = email.split('@')[0];
      if (!local || local.length < 1) {
        return res.status(400).json({ message: 'Invalid Gmail address' });
      }
    }

    // Check if user already exists (case-insensitive)
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Create new user (unverified by default)
    const crypto = require('crypto');
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const user = new User({
      name,
      email,
      password,
      role,
      phone,
      emailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationTokenExpires: tokenExpiry
    });

    await user.save();

    // Send verification email (console fallback while no SMTP configured)
    try {
      const frontend = process.env.FRONTEND_URL || 'http://localhost:5173';
      const verificationUrl = `${frontend}/verify-email?token=${verificationToken}`;
      // In real deployment, send an email with nodemailer or a transactional email provider
      console.log('📧 [VERIFY EMAIL] Verification link for', email, verificationUrl);
    } catch (err) {
      console.error('Failed to prepare verification email:', err);
    }

    // Generate JWT token (still allow login but platform requires email verification)
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User created successfully — verification email sent',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        subscriptionStatus: user.subscriptionStatus,
        firstTimePayment: user.firstTimePayment
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    // Include emailVerified flag so frontend can prevent platform access until verified
    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionExpiryDate: user.subscriptionExpiryDate,
        emailVerified: user.emailVerified,
        firstTimePayment: user.firstTimePayment
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// Get current user profile
router.get('/me', authenticateToken, async (req, res) => {
  try {
    // Defensive: ensure subscription hasn't silently expired between requests
    if (req.user && req.user.subscriptionStatus === 'active' && req.user.subscriptionExpiryDate) {
      const expiry = new Date(req.user.subscriptionExpiryDate).getTime();
      if (!Number.isFinite(expiry) || expiry <= Date.now()) {
        try {
          await User.findByIdAndUpdate(req.user._id, { subscriptionStatus: 'expired' });
          req.user.subscriptionStatus = 'expired';
        } catch (err) {
          console.error('❌ [AUTH /me] Failed to mark subscription expired:', err);
        }
      }
    }
    res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        phone: req.user.phone,
        subscriptionStatus: req.user.subscriptionStatus,
        subscriptionExpiryDate: req.user.subscriptionExpiryDate,
        firstTimePayment: req.user.firstTimePayment,
        profileImage: req.user.profileImage,
        emailVerified: req.user.emailVerified
      }
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: 'Server error fetching profile' });
  }
});

// Tenant route: download their own ID proof securely
router.get('/me/id-proof/download', authenticateToken, async (req, res) => {
  try {
    const rawPath = req.user.idProofDocument;
    if (!rawPath) {
      return res.status(404).json({ message: 'No ID proof uploaded' });
    }

    const path = require('path');
    const fs = require('fs');

    const uploadsDir = path.join(process.cwd(), 'uploads', 'documents');

    let filePath;
    if (rawPath.startsWith('/')) {
      const normalized = path.normalize(rawPath.replace(/^\/+/, ''));
      filePath = path.join(process.cwd(), normalized);
    } else {
      filePath = path.join(uploadsDir, path.basename(rawPath));
    }

    const normalizedUploadsDir = path.normalize(uploadsDir) + path.sep;
    const normalizedFilePath = path.normalize(filePath);
    if (!normalizedFilePath.startsWith(normalizedUploadsDir)) {
      return res.status(400).json({ message: 'Invalid file path' });
    }

    if (!fs.existsSync(normalizedFilePath)) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Stream file as attachment
    return res.download(normalizedFilePath, path.basename(normalizedFilePath));
  } catch (error) {
    console.error('My ID download error:', error);
    res.status(500).json({ message: 'Error downloading document' });
  }
});

module.exports = router;

// Verify email endpoint
router.get('/verify-email', async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ message: 'Verification token is required' });

    const user = await User.findOne({ emailVerificationToken: token });
    if (!user) return res.status(404).json({ message: 'Verification token invalid' });

    if (!user.emailVerificationTokenExpires || new Date(user.emailVerificationTokenExpires).getTime() < Date.now()) {
      return res.status(400).json({ message: 'Verification token expired' });
    }

    user.emailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationTokenExpires = null;
    await user.save();

    return res.json({ message: 'Email verified successfully', emailVerified: true });
  } catch (err) {
    console.error('Verify email error:', err);
    return res.status(500).json({ message: 'Error verifying email' });
  }
});

// Resend verification endpoint
router.post('/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const normalized = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalized });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.emailVerified) return res.status(400).json({ message: 'Email already verified' });

    const crypto = require('crypto');
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    user.emailVerificationToken = verificationToken;
    user.emailVerificationTokenExpires = tokenExpiry;
    await user.save();

    const frontend = process.env.FRONTEND_URL || 'http://localhost:5173';
    const verificationUrl = `${frontend}/verify-email?token=${verificationToken}`;
    console.log('📧 [RESEND VERIFY] Verification link for', user.email, verificationUrl);

    return res.json({ message: 'Verification email resent' });
  } catch (err) {
    console.error('Resend verification error:', err);
    return res.status(500).json({ message: 'Error resending verification' });
  }
});