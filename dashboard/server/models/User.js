const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    validate: {
      validator: function(v) {
        if (!v) return false;
        const email = String(v).trim().toLowerCase();
        const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
        if (!emailRegex.test(email)) return false;
        const disposableDomains = [
          'mailinator.com','10minutemail.com','tempmail.com','throwawaymail.com','guerrillamail.com','maildrop.cc','dispostable.com','yopmail.com','trashmail.com'
        ];
        const domain = email.split('@')[1];
        if (!domain) return false;
        if (disposableDomains.includes(domain)) return false;
        return true;
      },
      message: props => `${props.value} is not a valid or allowed email address`
    }
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['student', 'government_worker', 'family', 'landlord'],
    required: true
  },
  phone: {
    type: String,
    required: true
  },
  subscriptionStatus: {
    type: String,
    enum: ['inactive', 'active', 'expired'],
    default: 'inactive'
  },
  subscriptionExpiryDate: {
    type: Date,
    default: null
  },
  // Email verification fields
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailVerificationToken: {
    type: String,
    default: null
  },
  emailVerificationTokenExpires: {
    type: Date,
    default: null
  },
  firstTimePayment: {
    type: Boolean,
    default: true
  },
  idProofDocument: {
    type: String,
    default: null
  },
  profileImage: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);