const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Razorpay = require('razorpay');
const crypto = require('crypto');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { authenticateToken } = require('../middleware/auth');
const { 
  sendPaymentConfirmationEmail, 
  sendRenewalReminderEmail, 
  sendSubscriptionExpiredEmail 
} = require('../utils/email');

const router = express.Router();

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// Subscription constants
const SUBSCRIPTION_GRACE_PERIOD_DAYS = 7;
const SUBSCRIPTION_REMINDER_DAYS = 3;

// Get subscription pricing (in both USD and INR)
router.get('/pricing', (req, res) => {
  const pricing = {
    first_time: {
      student: { usd: 1.00, inr: 85 }, // $1 ≈ ₹85
      government_worker: { usd: 2.00, inr: 170 },
      family: { usd: 2.00, inr: 170 },
      landlord: { usd: 3.00, inr: 255 }
    },
    monthly_renewal: { usd: 1.00, inr: 85 }
  };
  
  res.json(pricing);
});

// Get user's current subscription status with detailed info
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const now = new Date();
    const expiryDate = new Date(user.subscriptionExpiryDate);
    
    let status = user.subscriptionStatus;
    let daysRemaining = 0;
    let isInGracePeriod = false;
    let shouldRenew = false;
    let gracePeriodDaysLeft = 0;
    
    if (status === 'active' && user.subscriptionExpiryDate) {
      daysRemaining = Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24));
      
      if (daysRemaining <= SUBSCRIPTION_REMINDER_DAYS) {
        shouldRenew = true;
      }
    }
    
    if (status === 'expired' && user.subscriptionExpiryDate) {
      const gracePeriodEnd = new Date(expiryDate);
      gracePeriodEnd.setDate(gracePeriodEnd.getDate() + SUBSCRIPTION_GRACE_PERIOD_DAYS);
      
      if (now <= gracePeriodEnd) {
        isInGracePeriod = true;
        gracePeriodDaysLeft = Math.ceil((gracePeriodEnd - now) / (1000 * 60 * 60 * 24));
      }
    }
    
    const lastPayment = await Payment.findOne({ 
      user: user._id, 
      status: 'completed' 
    }).sort({ createdAt: -1 });
    
    res.json({
      status: user.subscriptionStatus,
      expiryDate: user.subscriptionExpiryDate,
      daysRemaining: daysRemaining > 0 ? daysRemaining : 0,
      isInGracePeriod,
      gracePeriodDaysLeft,
      shouldRenew,
      nextPaymentAmount: {
        usd: user.firstTimePayment ? 
          (user.role === 'student' ? 1.00 : 
           user.role === 'landlord' ? 3.00 : 2.00) : 1.00,
        inr: user.firstTimePayment ?
          (user.role === 'student' ? 85 :
           user.role === 'landlord' ? 255 : 170) : 85
      },
      lastPayment: lastPayment ? {
        amount: lastPayment.amount,
        currency: lastPayment.currency,
        date: lastPayment.createdAt,
        type: lastPayment.subscriptionType,
        paymentMethod: lastPayment.paymentMethod
      } : null,
      featuresAvailable: {
        browseProperties: ['active', 'expired'].includes(user.subscriptionStatus),
        applyToProperties: user.subscriptionStatus === 'active',
        uploadDocuments: user.subscriptionStatus === 'active',
        contactLandlords: user.subscriptionStatus === 'active',
        listProperties: user.role === 'landlord' && user.subscriptionStatus === 'active'
      }
    });
  } catch (error) {
    console.error('Subscription status error:', error);
    res.status(500).json({ message: 'Error fetching subscription status' });
  }
});

// Check if user can make payment
router.get('/can-pay', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const now = new Date();
    
    if (user.subscriptionStatus === 'active' && user.subscriptionExpiryDate) {
      const expiryDate = new Date(user.subscriptionExpiryDate);
      if (expiryDate > now) {
        const daysRemaining = Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24));
        return res.json({
          canPay: false,
          reason: 'You already have an active subscription',
          daysRemaining,
          expiryDate
        });
      }
    }
    
    res.json({
      canPay: true,
      nextPaymentAmount: {
        usd: user.firstTimePayment ? 
          (user.role === 'student' ? 1.00 : 
           user.role === 'landlord' ? 3.00 : 2.00) : 1.00,
        inr: user.firstTimePayment ?
          (user.role === 'student' ? 85 :
           user.role === 'landlord' ? 255 : 170) : 85
      },
      subscriptionType: user.firstTimePayment ? 'first_time' : 'monthly_renewal'
    });
  } catch (error) {
    console.error('Can-pay check error:', error);
    res.status(500).json({ message: 'Error checking payment eligibility' });
  }
});

// ========== STRIPE PAYMENT ENDPOINTS ==========

// Create Stripe payment intent
router.post('/create-stripe-intent', authenticateToken, async (req, res) => {
  try {
    const { subscriptionType } = req.body;
    const user = req.user;
    const now = new Date();

    if (!['first_time', 'monthly_renewal'].includes(subscriptionType)) {
      return res.status(400).json({ message: 'Invalid subscription type' });
    }

    if (user.subscriptionStatus === 'active' && user.subscriptionExpiryDate) {
      const expiryDate = new Date(user.subscriptionExpiryDate);
      if (expiryDate > now) {
        return res.status(400).json({ 
          message: 'You already have an active subscription',
          expiryDate 
        });
      }
    }

    if (subscriptionType === 'first_time' && !user.firstTimePayment) {
      return res.status(400).json({ 
        message: 'First-time payment already completed. Please use monthly renewal.' 
      });
    }

    let amount;
    if (subscriptionType === 'first_time') {
      if (user.role === 'student') amount = 100;
      else if (user.role === 'government_worker' || user.role === 'family') amount = 200;
      else if (user.role === 'landlord') amount = 300;
    } else {
      amount = 100;
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      metadata: {
        userId: user._id.toString(),
        subscriptionType,
        userRole: user.role,
        userEmail: user.email,
        paymentMethod: 'stripe'
      }
    });

    const payment = new Payment({
      user: user._id,
      amount: amount / 100,
      currency: 'USD',
      subscriptionType,
      paymentMethod: 'stripe',
      stripePaymentIntentId: paymentIntent.id,
      status: 'pending',
      subscriptionPeriod: {
        startDate: new Date(),
        endDate: new Date(new Date().setMonth(new Date().getMonth() + 1))
      }
    });

    await payment.save();

    res.json({
      clientSecret: paymentIntent.client_secret,
      amount: amount / 100,
      currency: 'USD',
      paymentId: payment._id,
      subscriptionType,
      paymentMethod: 'stripe'
    });
  } catch (error) {
    console.error('Stripe intent creation error:', error);
    res.status(500).json({ message: 'Error creating payment intent' });
  }
});

// ========== RAZORPAY PAYMENT ENDPOINTS ==========

// Create Razorpay order
router.post('/create-razorpay-order', authenticateToken, async (req, res) => {
  try {
    const { subscriptionType } = req.body;
    const user = req.user;
    const now = new Date();

    if (!['first_time', 'monthly_renewal'].includes(subscriptionType)) {
      return res.status(400).json({ message: 'Invalid subscription type' });
    }

    if (user.subscriptionStatus === 'active' && user.subscriptionExpiryDate) {
      const expiryDate = new Date(user.subscriptionExpiryDate);
      if (expiryDate > now) {
        return res.status(400).json({ 
          message: 'You already have an active subscription',
          expiryDate 
        });
      }
    }

    if (subscriptionType === 'first_time' && !user.firstTimePayment) {
      return res.status(400).json({ 
        message: 'First-time payment already completed. Please use monthly renewal.' 
      });
    }

    // Calculate amount in paise (INR * 100)
    let amountInINR;
    if (subscriptionType === 'first_time') {
      if (user.role === 'student') amountInINR = 85;
      else if (user.role === 'government_worker' || user.role === 'family') amountInINR = 170;
      else if (user.role === 'landlord') amountInINR = 255;
    } else {
      amountInINR = 85;
    }

    const amountInPaise = amountInINR * 100;

    const options = {
      amount: amountInPaise,
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
      notes: {
        userId: user._id.toString(),
        subscriptionType,
        userRole: user.role,
        userEmail: user.email,
        paymentMethod: 'razorpay'
      }
    };

    const order = await razorpay.orders.create(options);

    // Create pending payment record
    const payment = new Payment({
      user: user._id,
      amount: amountInINR,
      currency: 'INR',
      subscriptionType,
      paymentMethod: 'razorpay',
      razorpayOrderId: order.id,
      status: 'pending',
      subscriptionPeriod: {
        startDate: new Date(),
        endDate: new Date(new Date().setMonth(new Date().getMonth() + 1))
      }
    });

    await payment.save();

    res.json({
      orderId: order.id,
      amount: amountInINR,
      currency: 'INR',
      paymentId: payment._id,
      subscriptionType,
      paymentMethod: 'razorpay',
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error('Razorpay order creation error:', error);
    res.status(500).json({ message: 'Error creating Razorpay order' });
  }
});

// Verify Razorpay payment
router.post('/verify-razorpay-payment', authenticateToken, async (req, res) => {
  try {
    const { 
      razorpay_order_id, 
      razorpay_payment_id, 
      razorpay_signature,
      paymentId,
      subscriptionType 
    } = req.body;
    
    const user = req.user;

    // Verify signature
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      await Payment.findByIdAndUpdate(paymentId, {
        status: 'failed',
        updatedAt: new Date()
      });
      return res.status(400).json({ message: 'Invalid payment signature' });
    }

    // Calculate subscription period
    const startDate = new Date();
    let endDate = new Date();
    
    if (user.subscriptionStatus === 'expired' && user.subscriptionExpiryDate) {
      const originalExpiry = new Date(user.subscriptionExpiryDate);
      const gracePeriodEnd = new Date(originalExpiry);
      gracePeriodEnd.setDate(gracePeriodEnd.getDate() + SUBSCRIPTION_GRACE_PERIOD_DAYS);
      
      if (startDate <= gracePeriodEnd) {
        endDate = new Date(originalExpiry);
        endDate.setMonth(endDate.getMonth() + 1);
      } else {
        endDate.setMonth(endDate.getMonth() + 1);
      }
    } else {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    // Update payment record
    const updatedPayment = await Payment.findByIdAndUpdate(
      paymentId,
      {
        status: 'completed',
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        subscriptionPeriod: {
          startDate,
          endDate
        },
        updatedAt: new Date()
      },
      { new: true }
    );

    // Update user subscription status
    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      {
        subscriptionStatus: 'active',
        subscriptionExpiryDate: endDate,
        firstTimePayment: subscriptionType === 'first_time' ? false : user.firstTimePayment
      },
      { new: true }
    );

    // Send payment confirmation email
    try {
      await sendPaymentConfirmationEmail(user.email, {
        name: user.name,
        role: user.role
      }, {
        transactionId: razorpay_payment_id,
        date: new Date(),
        type: subscriptionType === 'first_time' ? 'First Time Subscription' : 'Monthly Renewal',
        amount: updatedPayment.amount,
        currency: 'INR',
        period: {
          start: startDate,
          end: endDate
        }
      });
      console.log('✅ Payment confirmation email sent to:', user.email);
    } catch (emailError) {
      console.error('❌ Failed to send payment confirmation email:', emailError);
    }

    res.json({
      message: 'Payment verified and subscription activated',
      subscriptionExpiryDate: endDate,
      subscriptionStatus: 'active',
      payment: {
        id: updatedPayment._id,
        amount: updatedPayment.amount,
        currency: 'INR',
        type: updatedPayment.subscriptionType,
        paymentMethod: 'razorpay'
      },
      user: {
        subscriptionStatus: updatedUser.subscriptionStatus,
        firstTimePayment: updatedUser.firstTimePayment
      }
    });

  } catch (error) {
    console.error('Razorpay verification error:', error);
    res.status(500).json({ message: 'Error verifying payment' });
  }
});

// ========== COMMON PAYMENT CONFIRMATION (Stripe) ==========

// Confirm Stripe payment
router.post('/confirm-stripe-payment', authenticateToken, async (req, res) => {
  try {
    const { paymentIntentId, subscriptionType, paymentId } = req.body;
    const user = req.user;

    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status !== 'succeeded') {
      await Payment.findByIdAndUpdate(paymentId, {
        status: 'failed',
        updatedAt: new Date()
      });
      return res.status(400).json({ message: 'Payment not successful' });
    }

    const startDate = new Date();
    let endDate = new Date();
    
    if (user.subscriptionStatus === 'expired' && user.subscriptionExpiryDate) {
      const originalExpiry = new Date(user.subscriptionExpiryDate);
      const gracePeriodEnd = new Date(originalExpiry);
      gracePeriodEnd.setDate(gracePeriodEnd.getDate() + SUBSCRIPTION_GRACE_PERIOD_DAYS);
      
      if (startDate <= gracePeriodEnd) {
        endDate = new Date(originalExpiry);
        endDate.setMonth(endDate.getMonth() + 1);
      } else {
        endDate.setMonth(endDate.getMonth() + 1);
      }
    } else {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    const updatedPayment = await Payment.findByIdAndUpdate(
      paymentId,
      {
        status: 'completed',
        subscriptionPeriod: {
          startDate,
          endDate
        },
        updatedAt: new Date()
      },
      { new: true }
    );

    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      {
        subscriptionStatus: 'active',
        subscriptionExpiryDate: endDate,
        firstTimePayment: subscriptionType === 'first_time' ? false : user.firstTimePayment
      },
      { new: true }
    );

    // Send payment confirmation email
    try {
      await sendPaymentConfirmationEmail(user.email, {
        name: user.name,
        role: user.role
      }, {
        transactionId: paymentIntentId,
        date: new Date(),
        type: subscriptionType === 'first_time' ? 'First Time Subscription' : 'Monthly Renewal',
        amount: updatedPayment.amount,
        currency: 'USD',
        period: {
          start: startDate,
          end: endDate
        }
      });
      console.log('✅ Payment confirmation email sent to:', user.email);
    } catch (emailError) {
      console.error('❌ Failed to send payment confirmation email:', emailError);
    }

    res.json({
      message: 'Payment confirmed and subscription activated',
      subscriptionExpiryDate: endDate,
      subscriptionStatus: 'active',
      payment: {
        id: updatedPayment._id,
        amount: updatedPayment.amount,
        currency: 'USD',
        type: updatedPayment.subscriptionType,
        paymentMethod: 'stripe'
      },
      user: {
        subscriptionStatus: updatedUser.subscriptionStatus,
        firstTimePayment: updatedUser.firstTimePayment
      }
    });
  } catch (error) {
    console.error('Payment confirmation error:', error);
    res.status(500).json({ message: 'Error confirming payment' });
  }
});

// Get user's payment history
router.get('/payment-history', authenticateToken, async (req, res) => {
  try {
    const payments = await Payment.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate('user', 'name email role')
      .limit(20);

    const formattedPayments = payments.map(payment => ({
      id: payment._id,
      amount: payment.amount,
      currency: payment.currency,
      type: payment.subscriptionType === 'first_time' ? 'First Time' : 'Monthly Renewal',
      status: payment.status.charAt(0).toUpperCase() + payment.status.slice(1),
      date: payment.createdAt,
      period: {
        start: payment.subscriptionPeriod.startDate,
        end: payment.subscriptionPeriod.endDate
      },
      paymentMethod: payment.paymentMethod,
      stripeId: payment.stripePaymentIntentId,
      razorpayId: payment.razorpayPaymentId || payment.razorpayOrderId
    }));

    res.json({
      totalPayments: payments.length,
      totalSpent: payments.reduce((sum, payment) => sum + payment.amount, 0),
      payments: formattedPayments
    });
  } catch (error) {
    console.error('Payment history fetch error:', error);
    res.status(500).json({ message: 'Error fetching payment history' });
  }
});

// Check for users needing renewal reminders
router.get('/renewal-reminders', async (req, res) => {
  try {
    const now = new Date();
    const reminderDate = new Date();
    reminderDate.setDate(reminderDate.getDate() + SUBSCRIPTION_REMINDER_DAYS);

    const usersNeedingReminders = await User.find({
      subscriptionStatus: 'active',
      subscriptionExpiryDate: {
        $gte: now,
        $lte: reminderDate
      }
    }).select('name email role subscriptionExpiryDate');

    const emailResults = [];
    for (const user of usersNeedingReminders) {
      try {
        const daysRemaining = Math.ceil((user.subscriptionExpiryDate - now) / (1000 * 60 * 60 * 24));
        await sendRenewalReminderEmail(user.email, {
          name: user.name
        }, {
          daysRemaining,
          expiryDate: user.subscriptionExpiryDate
        });
        emailResults.push({ email: user.email, status: 'sent' });
        console.log(`✅ Renewal reminder sent to: ${user.email}`);
      } catch (emailError) {
        console.error(`❌ Failed to send renewal reminder to ${user.email}:`, emailError);
        emailResults.push({ email: user.email, status: 'failed' });
      }
    }

    res.json({
      count: usersNeedingReminders.length,
      users: usersNeedingReminders.map(user => ({
        name: user.name,
        email: user.email,
        role: user.role,
        expiryDate: user.subscriptionExpiryDate,
        daysRemaining: Math.ceil((user.subscriptionExpiryDate - now) / (1000 * 60 * 60 * 24))
      })),
      emailResults
    });
  } catch (error) {
    console.error('Renewal reminders error:', error);
    res.status(500).json({ message: 'Error fetching renewal reminders' });
  }
});

// Update subscription statuses (cron job)
router.post('/update-statuses', async (req, res) => {
  try {
    const now = new Date();
    
    const expiredUsers = await User.find({
      subscriptionStatus: 'active',
      subscriptionExpiryDate: { $lt: now }
    }).select('name email subscriptionExpiryDate');
    
    const expiredResult = await User.updateMany(
      {
        subscriptionStatus: 'active',
        subscriptionExpiryDate: { $lt: now }
      },
      {
        subscriptionStatus: 'expired'
      }
    );

    const expiredEmailResults = [];
    for (const user of expiredUsers) {
      try {
        await sendSubscriptionExpiredEmail(user.email, {
          name: user.name
        });
        expiredEmailResults.push({ email: user.email, status: 'sent' });
        console.log(`✅ Subscription expired email sent to: ${user.email}`);
      } catch (emailError) {
        console.error(`❌ Failed to send expired email to ${user.email}:`, emailError);
        expiredEmailResults.push({ email: user.email, status: 'failed' });
      }
    }

    const gracePeriodCutoff = new Date();
    gracePeriodCutoff.setDate(gracePeriodCutoff.getDate() - SUBSCRIPTION_GRACE_PERIOD_DAYS);
    
    const inactiveResult = await User.updateMany(
      {
        subscriptionStatus: 'expired',
        subscriptionExpiryDate: { $lt: gracePeriodCutoff }
      },
      {
        subscriptionStatus: 'inactive'
      }
    );

    res.json({
      message: 'Subscription statuses updated',
      stats: {
        expired: expiredResult.modifiedCount,
        expiredEmailsSent: expiredEmailResults.filter(r => r.status === 'sent').length,
        madeInactive: inactiveResult.modifiedCount,
        timestamp: now
      }
    });
  } catch (error) {
    console.error('Update statuses error:', error);
    res.status(500).json({ message: 'Error updating subscription statuses' });
  }
});

// Test email endpoint
router.post('/test-email/:type', authenticateToken, async (req, res) => {
  try {
    const { type } = req.params;
    const user = req.user;
    
    if (!['payment', 'reminder', 'expired'].includes(type)) {
      return res.status(400).json({ message: 'Invalid email type' });
    }

    switch (type) {
      case 'payment':
        await sendPaymentConfirmationEmail(user.email, {
          name: user.name,
          role: user.role
        }, {
          transactionId: 'test_' + Date.now(),
          date: new Date(),
          type: 'Test Payment',
          amount: 1.00,
          currency: 'USD',
          period: {
            start: new Date(),
            end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          }
        });
        break;
        
      case 'reminder':
        await sendRenewalReminderEmail(user.email, {
          name: user.name
        }, {
          daysRemaining: 3,
          expiryDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
        });
        break;
        
      case 'expired':
        await sendSubscriptionExpiredEmail(user.email, {
          name: user.name
        });
        break;
    }

    res.json({ message: `Test ${type} email sent successfully` });
  } catch (error) {
    console.error('Test email error:', error);
    res.status(500).json({ message: 'Error sending test email' });
  }
});

module.exports = router;