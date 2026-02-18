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
    // unique: true,
    lowercase: true,
    // validate: {
    //   validator: function(v) {
    //     if (!v) return false;
    //     const email = String(v).trim().toLowerCase();
    //     const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    //     if (!emailRegex.test(email)) return false;
    //     const disposableDomains = [
    //       'mailinator.com','10minutemail.com','tempmail.com','throwawaymail.com','guerrillamail.com','maildrop.cc','dispostable.com','yopmail.com','trashmail.com'
    //     ];
    //     const domain = email.split('@')[1];
    //     if (!domain) return false;
    //     if (disposableDomains.includes(domain)) return false;
    //     return true;
    //   },
    //   message: props => `${props.value} is not a valid or allowed email address`
    // }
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
    default: true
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
  },
  // Track when password was migrated/rehashed by this system
  passwordMigratedAt: {
    type: Date,
    default: null
  },
  // ===== NEW FIELDS FOR FORGOT PASSWORD FEATURE =====
  resetPasswordToken: {
    type: String,
    default: null
  },
  resetPasswordExpires: {
    type: Date,
    default: null
  },
  // ===== NEW FIELD FOR ADMIN PANEL =====
  isAdmin: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();
  
  try {
    // Hash the password with bcrypt
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    this.passwordMigratedAt = new Date();
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method - IMPROVED WITH ERROR HANDLING
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    // First check if password exists
    if (!this.password) {
      console.error('❌ [USER MODEL] No password stored for user:', this.email);
      return false;
    }
    
    // Check if password looks like a bcrypt hash (prefix $2a$ $2b$ $2y$ and length ~60)
    const bcryptHashRegex = /^\$2[aby]\$\d{2}\$.{53,}$/; // tolerant length check
    const isBcryptHash = bcryptHashRegex.test(this.password);
    
    if (!isBcryptHash) {
      console.error('❌ [USER MODEL] Password is not a bcrypt hash for user:', this.email);
      console.error('❌ [USER MODEL] Password format:', this.password.substring(0, 50));
      
      // For existing users with plain text passwords, we need to migrate them
      // For now, compare plain text (temporary fix)
      if (candidatePassword === this.password) {
        console.log('⚠️  [USER MODEL] Plain text match - user needs password migration:', this.email);
        // Auto-migrate: hash the password and save
        const salt = await bcrypt.genSalt(12);
        this.password = await bcrypt.hash(candidatePassword, salt);
        this.passwordMigratedAt = new Date();
        try {
          await this.save();
        } catch (e) {
          console.error('❌ [USER MODEL] Failed to auto-migrate plain password for', this.email, e);
        }
        console.log('✅ [USER MODEL] Password migrated to bcrypt for:', this.email);
        return true;
      }
      return false;
    }
    
    // Attempt normal bcrypt comparison, but handle some edge-cases where the
    // stored hash may have small prefix/encoding issues.
    try {
      const ok = await bcrypt.compare(candidatePassword, this.password);
      if (ok) return true;
    } catch (err) {
      console.error('❌ [USER MODEL] bcrypt.compare threw error for user', this.email, err);
    }

    // Try tolerant fixes: sometimes hashes are stored with escaped $ or wrong prefix
    // 1) Unescape \$ -> $
    if (this.password.indexOf('\\$') !== -1) {
      try {
        const unescaped = this.password.replace(/\\\$/g, '$');
        const ok = await bcrypt.compare(candidatePassword, unescaped);
        if (ok) {
          this.password = unescaped;
          this.passwordMigratedAt = new Date();
          try { await this.save(); } catch(e){}
          console.log('✅ [USER MODEL] Repaired escaped-dollar bcrypt hash for', this.email);
          return true;
        }
      } catch (e) {
        console.error('❌ [USER MODEL] Error while trying unescaped hash compare', e);
      }
    }

    // 2) Replace $2y$ with $2a$ and try
    if (this.password.startsWith('$2y$')) {
      try {
        const alt = this.password.replace(/^\$2y\$/, '$2a$');
        const ok = await bcrypt.compare(candidatePassword, alt);
        if (ok) {
          this.password = alt;
          this.passwordMigratedAt = new Date();
          try { await this.save(); } catch(e){}
          console.log('✅ [USER MODEL] Repaired $2y$ -> $2a$ for', this.email);
          return true;
        }
      } catch (e) {
        console.error('❌ [USER MODEL] Error while trying $2y$ replacement', e);
      }
    }

    // 3) Base64 decode stored value and try (some systems accidentally base64-encoded hashes)
    try {
      const base64Regex = /^[A-Za-z0-9+/=]+$/;
      if (base64Regex.test(this.password) && this.password.length > 60) {
        try {
          const decoded = Buffer.from(this.password, 'base64').toString('utf8');
          if (bcryptHashRegex.test(decoded)) {
            const ok = await bcrypt.compare(candidatePassword, decoded);
            if (ok) {
              this.password = decoded;
              this.passwordMigratedAt = new Date();
              try { await this.save(); } catch(e){}
              console.log('✅ [USER MODEL] Base64-decoded bcrypt hash repaired for', this.email);
              return true;
            }
          }
        } catch (e) {
          // ignore decode errors
        }
      }
    } catch (e) {}

    // If we reach here, bcrypt comparison failed for a valid-looking hash
    console.error('❌ [USER MODEL] bcrypt comparison failed for user:', this.email);
    return false;
  } catch (error) {
    console.error('❌ [USER MODEL] Error comparing password:', error);
    return false;
  }
};

// Attempt automated recovery strategies when login fails. Returns an object
// { recovered: boolean, reason: string }
userSchema.methods.attemptPasswordRecovery = async function(candidatePassword) {
  try {
    // If stored value is missing or empty
    if (!this.password) return { recovered: false, reason: 'no-password' };

    const bcryptHashRegex = /^\$2[aby]\$\d{2}\$.{53,}$/;
    // If not bcrypt hash but candidate matches plaintext, migrate
    if (!bcryptHashRegex.test(this.password) && candidatePassword === this.password) {
      const salt = await bcrypt.genSalt(12);
      this.password = await bcrypt.hash(candidatePassword, salt);
      this.passwordMigratedAt = new Date();
      await this.save();
      return { recovered: true, reason: 'plaintext-migrated' };
    }

    // Try comparePassword which includes tolerant strategies
    const ok = await this.comparePassword(candidatePassword);
    if (ok) return { recovered: true, reason: 'compare-password-success' };

    // At this point we could not recover
    return { recovered: false, reason: 'compare-failed' };
  } catch (e) {
    console.error('❌ [USER MODEL] attemptPasswordRecovery error for', this.email, e);
    return { recovered: false, reason: 'error' };
  }
};

// Static helper: detect whether a stored hash looks like a valid bcrypt hash
userSchema.statics.isValidBcryptHash = function(hash) {
  if (!hash || typeof hash !== 'string') return false;
  const bcryptHashRegex = /^\$2[aby]\$\d{2}\$.{53,}$/;
  return bcryptHashRegex.test(hash);
};

module.exports = mongoose.model('User', userSchema);