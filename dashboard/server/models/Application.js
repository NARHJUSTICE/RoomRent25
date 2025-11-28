const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  // For new application flow
  propertyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Property',
    required: true
  },
  propertyTitle: {
    type: String,
    required: true
  },
  applicant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  landlordId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // For legacy application flow (compatibility)
  property: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Property'
  },
  message: {
    type: String,
    default: ''
  },

  // Common fields
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'withdrawn'],
    default: 'pending'
  },
  moveInDate: {
    type: Date,
    required: true
  },
  duration: {
    type: String,
    required: true,
    enum: ['3 months', '6 months', '1 year', '2 years', 'Flexible']
  },
  occupation: {
    type: String,
    required: true
  },
  monthlyIncome: {
    type: Number,
    required: true
  },
  additionalInfo: {
    type: String,
    default: ''
  },
  appliedAt: {
    type: Date,
    default: Date.now
  },
  reviewedAt: {
    type: Date
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewNotes: {
    type: String,
    trim: true,
    maxlength: 1000
  }
  ,
  // Download logs for tenant ID document (landlord views/downloads)
  downloadLogs: [
    {
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      at: { type: Date, default: Date.now }
    }
  ]
}, {
  timestamps: true
});

// Compound index for efficient queries - FIXED VERSION
applicationSchema.index({ propertyId: 1, applicant: 1 }, { unique: true });
applicationSchema.index({ property: 1, applicant: 1 }, { unique: true, sparse: true });
applicationSchema.index({ applicant: 1, status: 1 });
applicationSchema.index({ propertyId: 1, status: 1 });
applicationSchema.index({ property: 1, status: 1 });

// CRITICAL: Add the export statement
module.exports = mongoose.model('Application', applicationSchema);