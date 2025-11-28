const express = require('express');
const { body, validationResult } = require('express-validator');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const Property = require('../models/Property');
const User = require('../models/User');
const { authenticateToken, requireSubscription, requireRole } = require('../middleware/auth');

const router = express.Router();

// ================== MULTER CONFIGURATION ==================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '../uploads/properties');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'property-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB file size limit
  }
});
// ================== END MULTER CONFIGURATION ==================

// Get all properties (for browsing) - ENHANCED FILTERING WITH NEW FIELDS
router.get('/', authenticateToken, requireSubscription, async (req, res) => {
  try {
    const { 
      propertyType, 
      minPrice, 
      maxPrice, 
      bedrooms, 
      bathrooms,
      city,
      status,
      amenities,
      genderPreference,    // NEW
      vegetarianPreference // NEW
    } = req.query;
    
    let query = { availability: 'available' };
    
    // Filter by property type
    if (propertyType) {
      query.propertyType = propertyType;
    }
    
    // Filter by price range
    if (minPrice || maxPrice) {
      query.rentPrice = {};
      if (minPrice) query.rentPrice.$gte = Number(minPrice);
      if (maxPrice) query.rentPrice.$lte = Number(maxPrice);
    }
    
    // Filter by bedrooms - FIXED FOR 4+ BEDROOMS
    if (bedrooms) {
      if (bedrooms === '4') {
        // For "4+ Bedrooms" filter, show properties with 4 or more bedrooms
        query.bedrooms = { $gte: 4 };
      } else {
        // For specific numbers (1, 2, 3), show exact match
        query.bedrooms = Number(bedrooms);
      }
    }

    // Filter by bathrooms
    if (bathrooms) {
      query.bathrooms = Number(bathrooms);
    }

    // Filter by city
    if (city) {
      query['address.city'] = { $regex: city, $options: 'i' };
    }

    // Filter by status
    if (status) {
      query.availability = status;
    }

    // Filter by amenities
    if (amenities) {
      const amenitiesArray = Array.isArray(amenities) ? amenities : [amenities];
      if (amenitiesArray.length > 0) {
        query.amenities = {
          $in: amenitiesArray.map(amenity => new RegExp(amenity, 'i'))
        };
      }
    }

    // NEW: Filter by gender preference
    if (genderPreference) {
      query.genderPreference = genderPreference;
    }

    // NEW: Filter by vegetarian preference
    if (vegetarianPreference) {
      query.vegetarianPreference = vegetarianPreference;
    }

    console.log('🔍 [FILTER DEBUG] Query parameters:', {
      propertyType,
      minPrice,
      maxPrice,
      bedrooms,
      bathrooms,
      city,
      status,
      amenities,
      genderPreference,
      vegetarianPreference
    });

    console.log('🔍 [FILTER DEBUG] MongoDB query:', JSON.stringify(query, null, 2));

    const properties = await Property.find(query)
      .populate('owner', 'name email phone profileImage')
      .sort({ createdAt: -1 })
      .limit(100);

    console.log(`🔍 [FILTER DEBUG] Found ${properties.length} properties matching filters`);

    res.json(properties);
  } catch (error) {
    console.error('Properties fetch error:', error);
    res.status(500).json({ message: 'Error fetching properties' });
  }
});

// Get landlord's own properties (for My Properties page)
router.get('/my-properties', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const properties = await Property.find({ owner: req.user._id })
      .sort({ createdAt: -1 });

    console.log(`📊 [DEBUG] Found ${properties.length} properties for user ${req.user._id}`);
    
    res.json(properties);
  } catch (error) {
    console.error('My properties fetch error:', error);
    res.status(500).json({ message: 'Error fetching your properties' });
  }
});

// Get single property details
router.get('/:id', authenticateToken, requireSubscription, async (req, res) => {
  try {
    console.log('🔍 [DEBUG] Fetching property with ID:', req.params.id);
    
    const property = await Property.findById(req.params.id)
      .populate('owner', 'name email phone profileImage');
    
    // DEBUG LINES:
    console.log('🔍 [DEBUG] Property found:', property ? 'Yes' : 'No');
    if (property) {
      console.log('🔍 [DEBUG] Property title:', property.title);
      console.log('🔍 [DEBUG] Property photos array:', property.photos);
      console.log('🔍 [DEBUG] Photos array length:', property.photos ? property.photos.length : 'No photos field');
      if (property.photos && property.photos.length > 0) {
        console.log('🔍 [DEBUG] First photo filename:', property.photos[0]);
      }
    }
    
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    res.json(property);
  } catch (error) {
    console.error('❌ [ERROR] Property fetch error:', error);
    res.status(500).json({ message: 'Error fetching property' });
  }
});

// Create new property (landlords only) - UPDATED VALIDATION
router.post('/', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord']),
  upload.array('photos', 10),
  body('title').notEmpty().withMessage('Title is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('houseNumber').notEmpty().withMessage('House number is required'),
  body('address.street').notEmpty().withMessage('Street address is required'),
  body('address.city').notEmpty().withMessage('City is required'),
  body('address.region').notEmpty().withMessage('Region is required'),
  body('address.postalCode').notEmpty().withMessage('Postal code is required'),
  body('address.country').notEmpty().withMessage('Country is required'),
  body('rentPrice').isNumeric().withMessage('Rent price must be a number'),
  body('propertyType').isIn(['apartment', 'house', 'room', 'studio']).withMessage('Valid property type is required'),
  body('bedrooms').isNumeric().withMessage('Number of bedrooms must be a number'),
  body('bathrooms').isNumeric().withMessage('Number of bathrooms must be a number'),
  // Allow coordinates to be optional here — server will attempt to geocode from address if missing
  body('location.coordinates').optional().isArray({ min: 2, max: 2 }).withMessage('Location coordinates must be an array with [lng, lat] when provided'),
  // NEW VALIDATIONS ADDED:
  body('genderPreference').isIn(['male', 'female', 'both']).withMessage('Valid gender preference is required'),
  body('vegetarianPreference').isIn(['both', 'vegetarian', 'non-vegetarian-exceptions']).withMessage('Valid vegetarian preference is required')
], async (req, res) => {
  try {
    console.log('🟢 [DEBUG] Step 1: Request passed all middleware');
    console.log('🟢 [DEBUG] User making request:', req.user._id);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ [DEBUG] Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }
    console.log('🟢 [DEBUG] Step 2: Validation passed');

    // Handle the uploaded files
    let photoFilenames = [];
    if (req.files && req.files.length > 0) {
      photoFilenames = req.files.map(file => file.filename);
      console.log('🖼️ [DEBUG] Uploaded files:', photoFilenames);
      console.log('🖼️ [DEBUG] Files info:', req.files.map(f => ({
        filename: f.filename,
        originalname: f.originalname,
        size: f.size,
        mimetype: f.mimetype
      })));
    }
    console.log('🟢 [DEBUG] Step 3: Files processed');

    // Coerce numeric fields and derive coordinates from either location.coordinates or longitude/latitude
    let lon, lat;
    if (req.body.location && Array.isArray(req.body.location.coordinates) && req.body.location.coordinates.length >= 2) {
      lon = parseFloat(req.body.location.coordinates[0]);
      lat = parseFloat(req.body.location.coordinates[1]);
    } else {
      lon = req.body.longitude ? parseFloat(req.body.longitude) : NaN;
      lat = req.body.latitude ? parseFloat(req.body.latitude) : NaN;
    }

    // If coordinates are missing/invalid, try to geocode from address (server-side fallback)
    if (!isFinite(lon) || !isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      console.log('⚙️ [GEOCODE] Attempting server-side geocode for address');
      const addressObj = req.body.address || {
        street: req.body.street,
        city: req.body.city,
        region: req.body.region,
        postalCode: req.body.postalCode,
        country: req.body.country
      };
      const addressParts = [addressObj.houseNumber || req.body.houseNumber, addressObj.street, addressObj.city, addressObj.region, addressObj.postalCode, addressObj.country]
        .filter(Boolean)
        .join(', ');

      if (!addressParts) {
        console.log('❌ [VALIDATION] No coordinates and no enough address to geocode');
        return res.status(400).json({ message: 'Invalid coordinates and insufficient address to geocode. Please provide coordinates or a full address.' });
      }

      try {
        const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addressParts)}&limit=1`;
        const resp = await fetch(nominatimUrl, { headers: { 'User-Agent': 'RoomRent25/1.0 (dev contact@example.com)' } });
        const results = await resp.json();
        if (Array.isArray(results) && results.length > 0) {
          lat = parseFloat(results[0].lat);
          lon = parseFloat(results[0].lon);
          console.log('📍 [GEOCODE] Server found coords from address:', { lat, lon });
        } else {
          console.log('❌ [GEOCODE] Server geocoding failed: no results for address', addressParts);
          return res.status(400).json({ message: 'Geocoding failed: could not find coordinates for the provided address' });
        }
      } catch (err) {
        console.error('❌ [GEOCODE] Server geocoding error:', err);
        return res.status(500).json({ message: 'Server geocoding failed (network). Please provide coordinates manually.' });
      }
    }

    const propertyData = {
      // Only copy allowed fields to avoid unexpected types
      title: req.body.title,
      description: req.body.description,
      houseNumber: req.body.houseNumber,
      address: req.body.address || {
        street: req.body.street,
        city: req.body.city,
        region: req.body.region,
        postalCode: req.body.postalCode,
        country: req.body.country
      },
      location: {
        type: 'Point',
        coordinates: [lon, lat]
      },
      rentPrice: Number(req.body.rentPrice),
      photos: photoFilenames,
      propertyType: req.body.propertyType,
      bedrooms: Number(req.body.bedrooms),
      bathrooms: Number(req.body.bathrooms),
      amenities: req.body.amenities || [],
      genderPreference: req.body.genderPreference,
      vegetarianPreference: req.body.vegetarianPreference,
      vegetarianExceptions: req.body.vegetarianExceptions || '',
      totalRooms: Number(req.body.totalRooms) || 1,
      availableRooms: Number(req.body.totalRooms) || 1,
      occupiedRooms: 0,
      owner: req.user._id
    };
    console.log('📝 [DEBUG] Property data to save:', propertyData);
    console.log('🟢 [DEBUG] Step 4: Property data prepared');

    const property = new Property(propertyData);
    await property.save();
    console.log('💾 [DEBUG] Step 5: Property saved to database with ID:', property._id);

    const populatedProperty = await Property.findById(property._id)
      .populate('owner', 'name email phone profileImage');
    console.log('🟢 [DEBUG] Step 6: Property populated');

    res.status(201).json({
      message: 'Property created successfully',
      property: populatedProperty
    });
    console.log('🟢 [DEBUG] Step 7: Response sent successfully');

  } catch (error) {
    console.error('❌ [ERROR] Property creation error:', error);
    console.error('❌ [ERROR] Stack trace:', error.stack);
    // If it's a Mongoose validation error, return 400 with details
    if (error.name === 'ValidationError') {
      const errors = Object.keys(error.errors).map(key => ({ field: key, message: error.errors[key].message }));
      return res.status(400).json({ message: 'Validation error', errors });
    }

    res.status(500).json({ message: 'Error creating property' });
  }
});

// Update property (landlords only, own properties)
router.put('/:id', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const property = await Property.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!property) {
      return res.status(404).json({ message: 'Property not found or unauthorized' });
    }

    Object.assign(property, req.body);
    await property.save();

    const updatedProperty = await Property.findById(property._id)
      .populate('owner', 'name email phone profileImage');

    res.json({
      message: 'Property updated successfully',
      property: updatedProperty
    });
  } catch (error) {
    console.error('Property update error:', error);
    res.status(500).json({ message: 'Error updating property' });
  }
});

// Delete property (landlords only, own properties)
router.delete('/:id', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const property = await Property.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!property) {
      return res.status(404).json({ message: 'Property not found or unauthorized' });
    }

    // AUTOMATIC FILE CLEANUP - Delete all associated media files WITH NULL SAFETY
    if (property.photos && property.photos.length > 0) {
      property.photos.forEach(photoFilename => {
        // ADD NULL CHECK HERE
        if (photoFilename && typeof photoFilename === 'string') {
          const filePath = path.join(__dirname, '../uploads/properties', photoFilename);
          
          // Check if file exists and delete it
          if (fs.existsSync(filePath)) {
            try {
              fs.unlinkSync(filePath);
              console.log(`✅ Deleted property file: ${photoFilename}`);
            } catch (fileError) {
              console.error(`❌ Error deleting file ${photoFilename}:`, fileError);
            }
          } else {
            console.log(`⚠️ File not found, skipping: ${photoFilename}`);
          }
        } else {
          console.log(`⚠️ Skipping invalid photo filename:`, photoFilename);
        }
      });
    }

    // Delete videos if you have them (also with null safety)
    if (property.videos && property.videos.length > 0) {
      property.videos.forEach(videoFilename => {
        // ADD NULL CHECK HERE TOO
        if (videoFilename && typeof videoFilename === 'string') {
          const filePath = path.join(__dirname, '../uploads/properties', videoFilename);
          
          if (fs.existsSync(filePath)) {
            try {
              fs.unlinkSync(filePath);
              console.log(`✅ Deleted property video: ${videoFilename}`);
            } catch (fileError) {
              console.error(`❌ Error deleting video ${videoFilename}:`, fileError);
            }
          } else {
            console.log(`⚠️ Video file not found, skipping: ${videoFilename}`);
          }
        } else {
          console.log(`⚠️ Skipping invalid video filename:`, videoFilename);
        }
      });
    }

    // Now delete the property from database
    await Property.findByIdAndDelete(req.params.id);

    res.json({ message: 'Property and associated files deleted successfully' });
  } catch (error) {
    console.error('Property deletion error:', error);
    res.status(500).json({ message: 'Error deleting property' });
  }
});

// Get landlord's properties (with interested users)
router.get('/my/properties', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const properties = await Property.find({ owner: req.user._id })
      .populate('interestedUsers.user', 'name email phone idProofDocument')
      .sort({ createdAt: -1 });

    res.json(properties);
  } catch (error) {
    console.error('My properties fetch error:', error);
    res.status(500).json({ message: 'Error fetching your properties' });
  }
});

// Express interest in property (users only)
router.post('/:id/interest', [
  authenticateToken,
  requireSubscription,
  requireRole(['student', 'government_worker', 'family'])
], async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // Check if user already expressed interest
    const alreadyInterested = property.interestedUsers.find(
      interested => interested.user.toString() === req.user._id.toString()
    );

    if (alreadyInterested) {
      return res.status(400).json({ message: 'You have already expressed interest in this property' });
    }

    // Check if user has uploaded ID proof
    if (!req.user.idProofDocument) {
      return res.status(400).json({ message: 'Please upload your ID proof document before expressing interest' });
    }

    property.interestedUsers.push({
      user: req.user._id,
      appliedAt: new Date()
    });

    await property.save();

    res.json({ message: 'Interest expressed successfully' });
  } catch (error) {
    console.error('Express interest error:', error);
    res.status(500).json({ message: 'Error expressing interest' });
  }
});

// Update property status (landlords only, own properties)
router.patch('/:id/status', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const { status } = req.body;
    
    console.log('🔧 [BACKEND DEBUG] Status update request:', {
      propertyId: req.params.id,
      newStatus: status,
      userId: req.user._id
    });
    
    // Validate status
    const validStatuses = ['available', 'rented', 'maintenance'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Must be: available, rented, or maintenance' });
    }

    const property = await Property.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!property) {
      return res.status(404).json({ message: 'Property not found or unauthorized' });
    }

    // Update only the status field
    property.availability = status;
    await property.save();

    const updatedProperty = await Property.findById(property._id)
      .populate('owner', 'name email phone profileImage');

    console.log('✅ [BACKEND DEBUG] Status updated successfully:', {
      propertyId: property._id,
      newStatus: status
    });

    res.json({
      message: `Property status updated to ${status}`,
      property: updatedProperty
    });
  } catch (error) {
    console.error('❌ [BACKEND DEBUG] Property status update error:', error);
    res.status(500).json({ message: 'Error updating property status' });
  }
});

module.exports = router;