const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { authenticateToken } = require('../middleware/auth');
const { sendPasswordResetEmail } = require('../utils/email');

const router = express.Router();

// Test route
router.get('/test', (req, res) => {
  res.json({ message: 'Auth routes working' });
});

// Register
router.post('/register', async (req, res) => {
  console.log('📝 Registration attempt:', req.body);
  try {
    let { name, email, password, role, phone } = req.body;
    email = String(email || '').trim().toLowerCase();

    console.log('📝 Creating user...');

    // Create new user and mark email verified (verification disabled)
    const user = new User({
      name,
      email,
      password,
      role,
      phone,
      emailVerified: true
    });

    console.log('📝 Saving user...');
    await user.save();
    console.log('✅ User saved successfully');

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        subscriptionStatus: user.subscriptionStatus,
        firstTimePayment: user.firstTimePayment,
        isAdmin: user.isAdmin || false
      }
    });
  } catch (error) {
    console.error('❌ Registration error:', error);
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

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const recoveryResult = await user.attemptPasswordRecovery(password);
    
    if (!recoveryResult.recovered) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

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
        firstTimePayment: user.firstTimePayment,
        isAdmin: user.isAdmin || false
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// ========== NEW: FORGOT PASSWORD FEATURE ==========

// Request password reset (sends email with reset link)
router.post('/forgot-password', [
  body('email').isEmail().withMessage('Valid email is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = req.body;
    console.log('🔑 [FORGOT PASSWORD] Request for:', email);

    // Find user
    const user = await User.findOne({ email });
    
    // Always return success even if user not found (security best practice)
    if (!user) {
      console.log('🔑 [FORGOT PASSWORD] User not found, but returning success');
      return res.json({ 
        message: 'If an account exists with this email, you will receive a password reset link.' 
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour from now

    // Hash the token before storing (security)
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Save to user
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = resetTokenExpiry;
    await user.save();

    // Create reset URL
    const resetURL = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;

    // Send email
    try {
      await sendPasswordResetEmail(user.email, resetURL);
      console.log('✅ [FORGOT PASSWORD] Email sent to:', email);
    } catch (emailError) {
      console.error('❌ [FORGOT PASSWORD] Email send failed:', emailError);
      // Still return success for security, but log the error
    }

    res.json({ 
      message: 'If an account exists with this email, you will receive a password reset link.' 
    });

  } catch (error) {
    console.error('❌ [FORGOT PASSWORD] Error:', error);
    res.status(500).json({ message: 'Error processing request' });
  }
});

// Verify reset token
router.get('/verify-reset-token/:token', async (req, res) => {
  try {
    const { token } = req.params;

    // Hash the token to compare with stored hash
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    // Find user with valid token
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ 
        valid: false, 
        message: 'Invalid or expired reset token' 
      });
    }

    res.json({ 
      valid: true, 
      message: 'Token is valid' 
    });

  } catch (error) {
    console.error('❌ [VERIFY TOKEN] Error:', error);
    res.status(500).json({ message: 'Error verifying token' });
  }
});

// Reset password with token
router.post('/reset-password/:token', [
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { token } = req.params;
    const { password } = req.body;

    // Hash the token to compare with stored hash
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    // Find user with valid token
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ 
        message: 'Invalid or expired reset token' 
      });
    }

    // Update password (will be hashed by pre-save hook)
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.passwordMigratedAt = new Date();
    await user.save();

    console.log('✅ [RESET PASSWORD] Password reset successful for:', user.email);

    res.json({ 
      message: 'Password has been reset successfully. You can now login with your new password.' 
    });

  } catch (error) {
    console.error('❌ [RESET PASSWORD] Error:', error);
    res.status(500).json({ message: 'Error resetting password' });
  }
});

// ========== NEW: CHANGE PASSWORD FEATURE (for logged in users) ==========

// Change password (authenticated users only)
router.post('/change-password', authenticateToken, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;
    const user = req.user;

    console.log('🔐 [CHANGE PASSWORD] Request for:', user.email);

    // Verify current password
    const isValid = await user.comparePassword(currentPassword);
    
    if (!isValid) {
      console.log('❌ [CHANGE PASSWORD] Current password invalid for:', user.email);
      return res.status(400).json({ 
        message: 'Current password is incorrect' 
      });
    }

    // Update to new password
    user.password = newPassword;
    user.passwordMigratedAt = new Date();
    await user.save();

    console.log('✅ [CHANGE PASSWORD] Password changed successfully for:', user.email);

    res.json({ 
      message: 'Password changed successfully' 
    });

  } catch (error) {
    console.error('❌ [CHANGE PASSWORD] Error:', error);
    res.status(500).json({ message: 'Error changing password' });
  }
});

// Get current user profile
router.get('/me', authenticateToken, async (req, res) => {
  try {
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
        emailVerified: req.user.emailVerified,
        passwordMigratedAt: req.user.passwordMigratedAt,
        isAdmin: req.user.isAdmin || false
      }
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: 'Server error fetching profile' });
  }
});

// Verify email endpoint (disabled)
router.get('/verify-email', async (req, res) => {
  return res.status(410).json({ message: 'Email verification is disabled on this server' });
});

// Resend verification endpoint (disabled)
router.post('/resend-verification', async (req, res) => {
  return res.status(410).json({ message: 'Email verification is disabled on this server' });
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

    return res.download(normalizedFilePath, path.basename(normalizedFilePath));
  } catch (error) {
    console.error('My ID download error:', error);
    res.status(500).json({ message: 'Error downloading document' });
  }
});

// Logout endpoint
router.post('/logout', (req, res) => {
  res.status(200).json({ message: 'Logged out successfully' });
});

// Debug endpoint: Check if user exists
router.get('/debug/user/:email', async (req, res) => {
  try {
    const { email } = req.params;
    const user = await User.findOne({ email });
    
    if (!user) {
      return res.json({ exists: false, email });
    }
    
    res.json({
      exists: true,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        hasPassword: !!user.password,
        isValidBcryptHash: User.isValidBcryptHash(user.password),
        subscriptionStatus: user.subscriptionStatus,
        passwordMigratedAt: user.passwordMigratedAt,
        isAdmin: user.isAdmin || false
      }
    });
    
  } catch (error) {
    console.error('❌ [DEBUG] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Password health check
router.get('/password-health', async (req, res) => {
  try {
    const results = {
      total: 0,
      validBcrypt: 0,
      missingPassword: 0,
      malformedHash: 0,
      samples: {
        malformed: [],
        missing: []
      }
    };

    const cursor = User.find({}).cursor();
    for (let user = await cursor.next(); user != null; user = await cursor.next()) {
      results.total++;
      const hash = user.password;
      if (!hash) {
        results.missingPassword++;
        if (results.samples.missing.length < 10) results.samples.missing.push({ email: user.email, id: user._id });
        continue;
      }

      if (User.isValidBcryptHash(hash)) {
        results.validBcrypt++;
      } else {
        results.malformedHash++;
        if (results.samples.malformed.length < 10) {
          results.samples.malformed.push({ email: user.email, id: user._id, storedPrefix: String(hash).substring(0, 40) });
        }
      }
    }

    res.json({ message: 'Password health check complete', results });
  } catch (err) {
    console.error('❌ [PASSWORD HEALTH] Error scanning users', err);
    res.status(500).json({ message: 'Error running password health check' });
  }
});

// Reset password endpoint (admin/emergency use)
router.post('/reset-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body;
    
    if (!email || !newPassword) {
      return res.status(400).json({ message: 'Email and new password are required' });
    }
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const salt = await bcrypt.genSalt(12);
    const hashed = await bcrypt.hash(newPassword, salt);
    await User.updateOne({ _id: user._id }, { 
      $set: { 
        password: hashed, 
        passwordMigratedAt: new Date() 
      } 
    });
    
    return res.json({ 
      message: 'Password reset successfully',
      note: 'User can now login with the new password'
    });
  } catch (error) {
    console.error('❌ [RESET] Password reset error:', error);
    res.status(500).json({ message: 'Error resetting password' });
  }
});

module.exports = router;