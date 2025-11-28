const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Property = require('../models/Property'); // 🆕 ADD THIS IMPORT
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Ensure upload directories exist
const uploadDirs = ['uploads/properties', 'uploads/documents', 'uploads/profiles'];
uploadDirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let uploadPath = 'uploads/';
    
    if (req.originalUrl.includes('property-media')) {
      uploadPath += 'properties/';
    } else if (req.originalUrl.includes('id-proof')) {
      uploadPath += 'documents/';
    } else if (req.originalUrl.includes('profile-image')) {
      uploadPath += 'profiles/';
    }
    
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (req.originalUrl.includes('property-media')) {
    // Allow images and videos for properties
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image and video files are allowed for properties'), false);
    }
  } else if (req.originalUrl.includes('id-proof')) {
    // Allow PDF, images for documents
    if (file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files are allowed for documents'), false);
    }
  } else {
    // Allow images for profiles
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for profiles'), false);
    }
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

// 🆕 ENHANCED: Upload property media with property validation
router.post('/property-media/:propertyId', authenticateToken, upload.array('media', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    // 🆕 Validate property exists and belongs to user
    const property = await Property.findOne({
      _id: req.params.propertyId,
      owner: req.user._id
    });

    if (!property) {
      // 🆕 Auto-cleanup: Delete uploaded files if property doesn't exist or unauthorized
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
          console.log(`🗑️ Deleted orphaned file: ${file.filename}`);
        }
      });
      
      return res.status(404).json({ 
        message: 'Property not found or you do not have permission to upload to this property' 
      });
    }

    const fileData = req.files.map(file => ({
      filename: file.filename,
      originalName: file.originalname,
      type: file.mimetype.startsWith('image/') ? 'image' : 'video',
      size: file.size
    }));

    // 🆕 Update property with new photos
    const newFilenames = fileData.map(file => file.filename);
    property.photos = [...(property.photos || []), ...newFilenames];
    await property.save();

    res.json({
      message: 'Files uploaded successfully and linked to property',
      files: fileData,
      propertyId: property._id
    });
  } catch (error) {
    // 🆕 Auto-cleanup on error
    if (req.files) {
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
          console.log(`🗑️ Deleted file due to error: ${file.filename}`);
        }
      });
    }
    
    console.error('Property media upload error:', error);
    res.status(500).json({ message: 'Error uploading files' });
  }
});

// Upload ID proof document
router.post('/id-proof', authenticateToken, upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No document uploaded' });
    }

    const documentUrl = `/uploads/documents/${req.file.filename}`;

    // Update user's ID proof document
    await User.findByIdAndUpdate(req.user._id, {
      idProofDocument: documentUrl
    });

    res.json({
      message: 'ID proof document uploaded successfully',
      documentUrl
    });
  } catch (error) {
    // 🆕 Cleanup on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.error('ID proof upload error:', error);
    res.status(500).json({ message: 'Error uploading document' });
  }
});

// Upload profile image
router.post('/profile-image', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image uploaded' });
    }

    const imageUrl = `/uploads/profiles/${req.file.filename}`;

    // Update user's profile image
    await User.findByIdAndUpdate(req.user._id, {
      profileImage: imageUrl
    });

    res.json({
      message: 'Profile image uploaded successfully',
      imageUrl
    });
  } catch (error) {
    // 🆕 Cleanup on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.error('Profile image upload error:', error);
    res.status(500).json({ message: 'Error uploading image' });
  }
});

// 🟢 CRITICAL FIX: Export the router and multer instance for use in other files
// Export the router first, then attach the `upload` property so both are available.
module.exports = router;
module.exports.upload = upload;