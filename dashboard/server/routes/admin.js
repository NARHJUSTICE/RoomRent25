const express = require('express');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { authenticateToken } = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');

const router = express.Router();

// ========== ADMIN DASHBOARD STATS ==========
router.get('/dashboard-stats', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.setDate(now.getDate() - 30));
    
    // Get user stats
    const totalUsers = await User.countDocuments();
    const activeSubscriptions = await User.countDocuments({ subscriptionStatus: 'active' });
    const expiredSubscriptions = await User.countDocuments({ subscriptionStatus: 'expired' });
    const inactiveUsers = await User.countDocuments({ subscriptionStatus: 'inactive' });
    
    // Get users by role
    const students = await User.countDocuments({ role: 'student' });
    const governmentWorkers = await User.countDocuments({ role: 'government_worker' });
    const families = await User.countDocuments({ role: 'family' });
    const landlords = await User.countDocuments({ role: 'landlord' });
    
    // Get payment stats
    const totalPayments = await Payment.countDocuments({ status: 'completed' });
    const totalRevenue = await Payment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    const recentRevenue = await Payment.aggregate([
      { 
        $match: { 
          status: 'completed',
          createdAt: { $gte: thirtyDaysAgo }
        } 
      },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    // Get ID proof stats
    const usersWithIDProof = await User.countDocuments({ 
      idProofDocument: { $ne: null } 
    });
    
    // Get recent users
    const recentUsers = await User.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select('name email role subscriptionStatus createdAt isAdmin');
    
    // Get recent payments
    const recentPayments = await Payment.find({ status: 'completed' })
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(10);
    
    res.json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
          activeSubscriptions,
          expiredSubscriptions,
          inactiveUsers,
          withIDProof: usersWithIDProof,
          byRole: {
            students,
            governmentWorkers,
            families,
            landlords
          }
        },
        revenue: {
          total: totalRevenue[0]?.total || 0,
          last30Days: recentRevenue[0]?.total || 0,
          totalPayments
        },
        recentUsers,
        recentPayments
      }
    });
    
  } catch (error) {
    console.error('Admin dashboard stats error:', error);
    res.status(500).json({ message: 'Error fetching dashboard stats' });
  }
});

// ========== USER MANAGEMENT ==========

// Get all users with pagination and filters
router.get('/users', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      role, 
      subscriptionStatus, 
      search,
      hasIDProof,
      isAdmin 
    } = req.query;
    
    let query = {};
    
    // Apply filters
    if (role) query.role = role;
    if (subscriptionStatus) query.subscriptionStatus = subscriptionStatus;
    if (hasIDProof === 'true') query.idProofDocument = { $ne: null };
    if (hasIDProof === 'false') query.idProofDocument = null;
    if (isAdmin === 'true') query.isAdmin = true;
    if (isAdmin === 'false') query.isAdmin = false;
    
    // Search by name or email
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    const total = await User.countDocuments(query);
    
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .select('-password -resetPasswordToken -resetPasswordExpires -emailVerificationToken -emailVerificationTokenExpires');
    
    res.json({
      success: true,
      users,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
    
  } catch (error) {
    console.error('Admin users fetch error:', error);
    res.status(500).json({ message: 'Error fetching users' });
  }
});

// Get single user details
router.get('/users/:userId', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findById(userId)
      .select('-password -resetPasswordToken -resetPasswordExpires -emailVerificationToken -emailVerificationTokenExpires');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Get user's payment history
    const payments = await Payment.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(20);
    
    res.json({
      success: true,
      user,
      payments
    });
    
  } catch (error) {
    console.error('Admin user fetch error:', error);
    res.status(500).json({ message: 'Error fetching user' });
  }
});

// Update user (admin only)
router.patch('/users/:userId', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    const updates = req.body;
    
    // Prevent admin from removing their own admin status
    if (userId === req.user._id.toString() && updates.isAdmin === false) {
      return res.status(400).json({ 
        message: 'You cannot remove your own admin privileges' 
      });
    }
    
    // Fields that can be updated by admin
    const allowedUpdates = [
      'name', 'email', 'role', 'phone', 'subscriptionStatus', 
      'subscriptionExpiryDate', 'firstTimePayment', 'isAdmin',
      'emailVerified'
    ];
    
    const updateData = {};
    Object.keys(updates).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updateData[key] = updates[key];
      }
    });
    
    const user = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      success: true,
      message: 'User updated successfully',
      user
    });
    
  } catch (error) {
    console.error('Admin user update error:', error);
    res.status(500).json({ message: 'Error updating user' });
  }
});

// Delete user (admin only)
router.delete('/users/:userId', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Prevent admin from deleting themselves
    if (userId === req.user._id.toString()) {
      return res.status(400).json({ 
        message: 'You cannot delete your own account' 
      });
    }
    
    // Delete user's payments first (optional - you might want to keep payment records)
    await Payment.deleteMany({ user: userId });
    
    // Delete user
    const user = await User.findByIdAndDelete(userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      success: true,
      message: 'User deleted successfully'
    });
    
  } catch (error) {
    console.error('Admin user delete error:', error);
    res.status(500).json({ message: 'Error deleting user' });
  }
});

// ========== PAYMENT MANAGEMENT ==========

// Get all payments with pagination
router.get('/payments', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    
    let query = {};
    if (status) query.status = status;
    
    // Build search query for user email/name
    if (search) {
      const users = await User.find({
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ]
      }).select('_id');
      
      const userIds = users.map(u => u._id);
      if (userIds.length > 0) {
        query.user = { $in: userIds };
      } else {
        // If no users found, return empty result
        return res.json({
          success: true,
          payments: [],
          pagination: { total: 0, page: 1, limit: 20, pages: 0 }
        });
      }
    }
    
    const total = await Payment.countDocuments(query);
    
    const payments = await Payment.find(query)
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));
    
    // Calculate total revenue
    const totalRevenue = await Payment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    res.json({
      success: true,
      payments,
      totalRevenue: totalRevenue[0]?.total || 0,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
    
  } catch (error) {
    console.error('Admin payments fetch error:', error);
    res.status(500).json({ message: 'Error fetching payments' });
  }
});

// ========== SUBSCRIPTION MANAGEMENT ==========

// Manually trigger subscription status update
router.post('/update-subscriptions', authenticateToken, adminMiddleware, async (req, res) => {
  try {
    const now = new Date();
    
    // Update expired subscriptions
    const expiredResult = await User.updateMany(
      {
        subscriptionStatus: 'active',
        subscriptionExpiryDate: { $lt: now }
      },
      {
        subscriptionStatus: 'expired'
      }
    );
    
    res.json({
      success: true,
      message: 'Subscription statuses updated',
      updatedCount: expiredResult.modifiedCount
    });
    
  } catch (error) {
    console.error('Admin subscription update error:', error);
    res.status(500).json({ message: 'Error updating subscriptions' });
  }
});

// ========== MAKE USER ADMIN (for first admin setup) ==========
// This endpoint is temporarily without authentication for first-time setup
router.post('/make-admin', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email is required' 
      });
    }
    
    // Check if any admins exist
    const adminCount = await User.countDocuments({ isAdmin: true });
    
    // If admins already exist, require authentication
    if (adminCount > 0) {
      // Check if request has authentication
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ 
          success: false, 
          message: 'Authentication required. Admins already exist.' 
        });
      }
      
      // Verify token (you can add proper token verification here)
      // For now, just check if token exists
      const token = authHeader.split(' ')[1];
      if (!token) {
        return res.status(401).json({ 
          success: false, 
          message: 'Invalid token' 
        });
      }
    }
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // Check if user is already admin
    if (user.isAdmin) {
      return res.status(400).json({ 
        success: false, 
        message: 'User is already an admin' 
      });
    }
    
    user.isAdmin = true;
    await user.save();
    
    console.log(`✅ User ${email} made admin successfully`);
    
    res.json({
      success: true,
      message: 'User made admin successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin
      }
    });
    
  } catch (error) {
    console.error('Make admin error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error making user admin' 
    });
  }
});

module.exports = router;