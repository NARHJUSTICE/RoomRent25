const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  houseNumber: {
    type: String,
    required: true
  },
  address: {
    street: { type: String, required: true },
    city: { type: String, required: true },
    region: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true }
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  rentPrice: {
    type: Number,
    required: true
  },
  photos: [{
    type: String
  }],
  videos: [{
    type: String
  }],
  amenities: [{
    type: String
  }],
  propertyType: {
    type: String,
    enum: ['apartment', 'house', 'room', 'studio'],
    required: true
  },
  bedrooms: {
    type: Number,
    required: true
  },
  bathrooms: {
    type: Number,
    required: true
  },
  // NEW: Multi-room tracking system
  totalRooms: {
    type: Number,
    required: true,
    default: 1,
    min: 1
  },
  availableRooms: {
    type: Number,
    required: true,
    default: 1,
    min: 0
  },
  occupiedRooms: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  // UPDATED: Availability now calculated based on rooms
  availability: {
    type: String,
    enum: ['available', 'rented', 'maintenance'],
    default: 'available'
  },
  // NEW FIELDS ADDED:
  genderPreference: {
    type: String,
    enum: ['male', 'female', 'both'],
    default: 'both',
    required: true
  },
  vegetarianPreference: {
    type: String,
    enum: ['both', 'vegetarian', 'non-vegetarian-exceptions'],
    default: 'both',
    required: true
  },
  vegetarianExceptions: {
    type: String,
    default: ''
  },
  interestedUsers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    appliedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application'
    }
  }]
}, {
  timestamps: true
});

// NEW: Virtual for automatic availability calculation
propertySchema.virtual('isAvailable').get(function() {
  return this.availableRooms > 0 && this.availability === 'available';
});

// NEW: Method to update room counts when application is approved
propertySchema.methods.roomRented = async function() {
  if (this.availableRooms > 0) {
    this.availableRooms -= 1;
    this.occupiedRooms += 1;
    
    // Update overall availability status
    if (this.availableRooms === 0) {
      this.availability = 'rented';
    }
    
    await this.save();
    return true;
  }
  return false;
};

// NEW: Method to make room available again (if needed)
propertySchema.methods.roomAvailable = async function() {
  if (this.occupiedRooms > 0) {
    this.availableRooms += 1;
    this.occupiedRooms -= 1;
    
    // Update overall availability status
    if (this.availability === 'rented' && this.availableRooms > 0) {
      this.availability = 'available';
    }
    
    await this.save();
    return true;
  }
  return false;
};

// NEW: Pre-save middleware to sync availability with room counts
propertySchema.pre('save', function(next) {
  // Auto-calculate availability based on room counts
  if (this.availability === 'available' && this.availableRooms === 0) {
    this.availability = 'rented';
  } else if (this.availability === 'rented' && this.availableRooms > 0) {
    this.availability = 'available';
  }
  
  // Ensure room counts are consistent
  if (this.availableRooms + this.occupiedRooms > this.totalRooms) {
    this.availableRooms = this.totalRooms - this.occupiedRooms;
  }
  
  next();
});

// Create geospatial index for location-based queries
propertySchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Property', propertySchema);