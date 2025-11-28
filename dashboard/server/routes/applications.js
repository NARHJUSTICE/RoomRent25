const express = require('express');
const Application = require('../models/Application');
const Property = require('../models/Property');
const User = require('../models/User');
const { authenticateToken, requireSubscription, requireRole } = require('../middleware/auth');

const router = express.Router();

// Debug: Check if Application model is loaded correctly
console.log('🔍 [DEBUG] Application model loaded:', typeof Application);
console.log('🔍 [DEBUG] Application.findOne:', typeof Application.findOne);

// NEW ROUTE: Submit application (UPDATED WITH MULTI-ROOM SUPPORT)
router.post('/', [
  authenticateToken,
  requireSubscription,
  requireRole(['student', 'government_worker', 'family'])
], async (req, res) => {
  try {
    const { 
      propertyId, 
      propertyTitle, 
      landlordId, 
      moveInDate, 
      duration, 
      occupation, 
      monthlyIncome, 
      additionalInfo 
    } = req.body;

    console.log('🔄 [BACKEND DEBUG] Application submission data:', req.body);
    console.log('🔄 [BACKEND DEBUG] User making request:', req.user._id);

    // Check if property exists
    const property = await Property.findById(propertyId);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // UPDATED: Check if property has available rooms (instead of just availability status)
    if (property.availableRooms <= 0) {
      return res.status(400).json({ message: 'This property has no available rooms' });
    }

    // UPDATED: Check for existing applications with smarter logic
    const existingApplications = await Application.find({
      $or: [
        { propertyId: propertyId, applicant: req.user._id },
        { property: propertyId, applicant: req.user._id }
      ]
    });

    // NEW: Allow re-application if previous application was rejected AND rooms are available
    const pendingApplication = existingApplications.find(app => app.status === 'pending');
    if (pendingApplication) {
      return res.status(400).json({ message: 'You already have a pending application for this property' });
    }

    // NEW: If user has rejected application but rooms are available, allow re-application
    const rejectedApplication = existingApplications.find(app => app.status === 'rejected');
    if (rejectedApplication && property.availableRooms > 0) {
      console.log('🔄 [RE-APPLICATION] Allowing re-application for previously rejected user');
      // Continue with new application creation
    }

    // Create application with new fields
    const application = new Application({
      propertyId: propertyId,
      property: propertyId,
      propertyTitle: propertyTitle,
      applicant: req.user._id,
      landlordId: landlordId,
      moveInDate: new Date(moveInDate),
      duration: duration,
      occupation: occupation,
      monthlyIncome: monthlyIncome,
      additionalInfo: additionalInfo || '',
      status: 'pending'
    });

    await application.save();
    console.log('✅ [BACKEND DEBUG] Application saved successfully:', application._id);

    // Add to property's interested users
    property.interestedUsers.push({
      user: req.user._id,
      appliedAt: new Date(),
      status: 'pending',
      applicationId: application._id
    });

    await property.save();

    // Populate application with user and property details
    const populatedApplication = await Application.findById(application._id)
      .populate('applicant', 'name email phone profileImage')
      .populate('propertyId', 'title rentPrice address totalRooms availableRooms')
      .populate('property', 'title rentPrice address totalRooms availableRooms');

    res.status(201).json({
      message: 'Application submitted successfully',
      application: populatedApplication
    });

  } catch (error) {
    console.error('❌ [BACKEND ERROR] Application submission error:', error);
    
    // Handle duplicate key error specifically
    if (error.code === 11000) {
      return res.status(400).json({ message: 'You have already applied for this property' });
    }
    
    res.status(500).json({ message: 'Error submitting application' });
  }
});

// Submit application for a property (UPDATED WITH MULTI-ROOM SUPPORT)
router.post('/:propertyId/apply', [
  authenticateToken,
  requireSubscription,
  requireRole(['student', 'government_worker', 'family'])
], async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { message } = req.body;

    // Check if property exists
    const property = await Property.findById(propertyId);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // UPDATED: Check if property has available rooms
    if (property.availableRooms <= 0) {
      return res.status(400).json({ message: 'This property has no available rooms' });
    }

    // UPDATED: Check for existing applications with smarter logic
    const existingApplications = await Application.find({
      $or: [
        { property: propertyId, applicant: req.user._id },
        { propertyId: propertyId, applicant: req.user._id }
      ]
    });

    // NEW: Allow re-application if previous application was rejected AND rooms are available
    const pendingApplication = existingApplications.find(app => app.status === 'pending');
    if (pendingApplication) {
      return res.status(400).json({ message: 'You already have a pending application for this property' });
    }

    // Check if user has uploaded ID proof
    if (!req.user.idProofDocument) {
      return res.status(400).json({ message: 'Please upload your ID proof document before applying' });
    }

    // Create application
    const application = new Application({
      property: propertyId,
      propertyId: propertyId,
      applicant: req.user._id,
      message: message || ''
    });

    await application.save();

    // Add to property's interested users
    property.interestedUsers.push({
      user: req.user._id,
      appliedAt: new Date(),
      status: 'pending',
      applicationId: application._id
    });

    await property.save();

    // Populate application with user and property details
    const populatedApplication = await Application.findById(application._id)
      .populate('applicant', 'name email phone profileImage idProofDocument')
      .populate('property', 'title rentPrice address totalRooms availableRooms')
      .populate('propertyId', 'title rentPrice address totalRooms availableRooms');

    res.status(201).json({
      message: 'Application submitted successfully',
      application: populatedApplication
    });

  } catch (error) {
    console.error('Application submission error:', error);
    res.status(500).json({ message: 'Error submitting application' });
  }
});

// Get landlord's applications (all properties) - FIXED VERSION
router.get('/landlord/applications', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    console.log('🔄 [LANDLORD-APPS DEBUG] Landlord ID:', req.user._id);

    // Find all properties owned by landlord
    const landlordProperties = await Property.find({ owner: req.user._id }).select('_id');
    const propertyIds = landlordProperties.map(p => p._id);
    
    console.log('🔄 [LANDLORD-APPS DEBUG] Landlord property IDs:', propertyIds);

    // FIX: Query BOTH property and propertyId fields
    let query = {
      $or: [
        { property: { $in: propertyIds } },    // For old applications
        { propertyId: { $in: propertyIds } }   // For new applications
      ]
    };
    
    if (status && status !== 'all') {
      query.status = status;
    }

    console.log('🔄 [LANDLORD-APPS DEBUG] Final query:', JSON.stringify(query));

    const applications = await Application.find(query)
      .populate('applicant', 'name email phone profileImage idProofDocument role')
      .populate('downloadLogs.by', 'name email')
      .populate('property', 'title rentPrice address photos availability totalRooms availableRooms')
      .populate('propertyId', 'title rentPrice address photos availability totalRooms availableRooms') // Populate propertyId too
      .sort({ appliedAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    console.log('🔄 [LANDLORD-APPS DEBUG] Applications found:', applications.length);

    // Transform applications to have consistent structure for frontend
    const transformedApplications = applications.map(app => {
      // Use propertyId data if property is null/undefined (for new applications)
      const propertyData = app.property || app.propertyId;
      const applicantData = app.applicant || {};
      
      return {
        _id: app._id,
        status: app.status,
        message: app.message || app.additionalInfo,
        appliedAt: app.appliedAt,
        reviewedAt: app.reviewedAt,
        reviewNotes: app.reviewNotes,
        moveInDate: app.moveInDate,
        duration: app.duration,
        occupation: app.occupation,
        monthlyIncome: app.monthlyIncome,
        additionalInfo: app.additionalInfo,
        applicant: {
          _id: applicantData._id,
          name: applicantData.name || 'Unknown Applicant',
          email: applicantData.email || 'No email',
          phone: applicantData.phone || 'No phone',
          profileImage: applicantData.profileImage,
          idProofDocument: applicantData.idProofDocument,
          role: applicantData.role || 'Not specified'
        },
        property: {
          _id: propertyData?._id,
          title: app.propertyTitle || propertyData?.title || 'Unknown Property',
          rentPrice: propertyData?.rentPrice || 0,
          address: propertyData?.address || {},
          photos: propertyData?.photos || [],
          availability: propertyData?.availability,
          totalRooms: propertyData?.totalRooms || 1,
          availableRooms: propertyData?.availableRooms || 0,
          occupiedRooms: propertyData?.occupiedRooms || 0,
          owner: propertyData?.owner
        },
        // Keep original fields for reference
        _propertyId: app.propertyId,
        _property: app.property
        ,
        // Audit data
        downloadsCount: app.downloadLogs ? app.downloadLogs.length : 0,
        downloadLogs: (app.downloadLogs || []).map(dl => ({ by: dl.by ? { _id: dl.by._id, name: dl.by.name, email: dl.by.email } : null, at: dl.at }))
      };
    });

    const total = await Application.countDocuments(query);

    console.log('✅ [LANDLORD-APPS DEBUG] Sending applications:', transformedApplications.length);

    res.json({
      applications: transformedApplications,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });

  } catch (error) {
    console.error('❌ [LANDLORD-APPS ERROR] Landlord applications fetch error:', error);
    res.status(500).json({ message: 'Error fetching applications' });
  }
});

// Get applications for a specific property
router.get('/property/:propertyId/applications', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { status } = req.query;

    // Verify landlord owns the property
    const property = await Property.findOne({
      _id: propertyId,
      owner: req.user._id
    });

    if (!property) {
      return res.status(404).json({ message: 'Property not found or unauthorized' });
    }

    // FIX: Query both property and propertyId fields
    let query = {
      $or: [
        { property: propertyId },
        { propertyId: propertyId }
      ]
    };
    
    if (status && status !== 'all') {
      query.status = status;
    }

    const applications = await Application.find(query)
      .populate('applicant', 'name email phone profileImage idProofDocument role')
      .populate('downloadLogs.by', 'name email')
      .populate('property', 'title rentPrice address photos availability totalRooms availableRooms')
      .populate('propertyId', 'title rentPrice address photos availability totalRooms availableRooms')
      .sort({ appliedAt: -1 });

    // Transform applications for consistent structure
    const transformedApplications = applications.map(app => {
      const propertyData = app.property || app.propertyId;
      const applicantData = app.applicant || {};
      
      return {
        _id: app._id,
        status: app.status,
        message: app.message || app.additionalInfo,
        appliedAt: app.appliedAt,
        reviewedAt: app.reviewedAt,
        reviewNotes: app.reviewNotes,
        applicant: {
          _id: applicantData._id,
          name: applicantData.name || 'Unknown Applicant',
          email: applicantData.email || 'No email',
          phone: applicantData.phone || 'No phone',
          profileImage: applicantData.profileImage,
          idProofDocument: applicantData.idProofDocument,
          role: applicantData.role || 'Not specified'
        },
        property: {
          _id: propertyData?._id,
          title: app.propertyTitle || propertyData?.title || 'Unknown Property',
          rentPrice: propertyData?.rentPrice || 0,
          address: propertyData?.address || {},
          photos: propertyData?.photos || [],
          availability: propertyData?.availability,
          totalRooms: propertyData?.totalRooms || 1,
          availableRooms: propertyData?.availableRooms || 0,
          occupiedRooms: propertyData?.occupiedRooms || 0
        }
        ,
        downloadsCount: app.downloadLogs ? app.downloadLogs.length : 0,
        downloadLogs: (app.downloadLogs || []).map(dl => ({ by: dl.by ? { _id: dl.by._id, name: dl.by.name, email: dl.by.email } : null, at: dl.at }))
      };
    });

    res.json(transformedApplications);

  } catch (error) {
    console.error('Property applications fetch error:', error);
    res.status(500).json({ message: 'Error fetching property applications' });
  }
});

// Update application status (approve/reject) - UPDATED WITH MULTI-ROOM SUPPORT
router.patch('/:applicationId/status', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { status, reviewNotes } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Must be: approved or rejected' });
    }

    const application = await Application.findById(applicationId)
      .populate('property')
      .populate('propertyId');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    // Get the actual property reference (could be in property or propertyId)
    const propertyRef = application.property || application.propertyId;

    // Verify landlord owns the property
    if (propertyRef.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized to update this application' });
    }

    // Update application
    application.status = status;
    application.reviewedAt = new Date();
    application.reviewedBy = req.user._id;
    application.reviewNotes = reviewNotes || '';

    await application.save();

    // Update property's interestedUsers array
    await Property.updateOne(
      {
        _id: propertyRef._id,
        'interestedUsers.applicationId': applicationId
      },
      {
        $set: {
          'interestedUsers.$.status': status
        }
      }
    );

    // UPDATED: Multi-room logic for approved applications
    if (status === 'approved') {
      // Use the new roomRented method to update room counts
      const property = await Property.findById(propertyRef._id);
      const roomRented = await property.roomRented();
      
      if (!roomRented) {
        return res.status(400).json({ message: 'No available rooms to rent' });
      }

      console.log(`✅ [ROOM RENTED] Room occupied. Available rooms: ${property.availableRooms}, Occupied: ${property.occupiedRooms}`);

      // NEW: Only reject other applications if this was the LAST available room
      if (property.availableRooms === 0) {
        console.log('🔄 [LAST ROOM] Last room rented, rejecting other pending applications');
        
        // Reject other pending applications for this property
        await Application.updateMany(
          {
            $or: [
              { property: propertyRef._id, status: 'pending', _id: { $ne: applicationId } },
              { propertyId: propertyRef._id, status: 'pending', _id: { $ne: applicationId } }
            ]
          },
          {
            status: 'rejected',
            reviewedAt: new Date(),
            reviewedBy: req.user._id,
            reviewNotes: 'All rooms have been rented'
          }
        );

        // Update other interested users in property
        await Property.updateMany(
          {
            _id: propertyRef._id,
            'interestedUsers.status': 'pending',
            'interestedUsers.applicationId': { $ne: applicationId }
          },
          {
            $set: {
              'interestedUsers.$.status': 'rejected'
            }
          }
        );
      } else {
        console.log(`🔄 [ROOMS REMAINING] ${property.availableRooms} rooms still available, keeping other applications pending`);
        // Other applications remain pending since rooms are still available
      }
    }

    const updatedApplication = await Application.findById(applicationId)
      .populate('applicant', 'name email phone profileImage idProofDocument role')
      .populate('property', 'title rentPrice address totalRooms availableRooms')
      .populate('propertyId', 'title rentPrice address totalRooms availableRooms')
      .populate('reviewedBy', 'name');

    // Transform for consistent response
    const propertyData = updatedApplication.property || updatedApplication.propertyId;
    const transformedApplication = {
      ...updatedApplication.toObject(),
      property: propertyData
    };

    res.json({
      message: `Application ${status} successfully`,
      application: transformedApplication
    });

  } catch (error) {
    console.error('Application status update error:', error);
    res.status(500).json({ message: 'Error updating application status' });
  }
});

// Get tenant's applications - UPDATED WITH ROOM INFO
router.get('/my-applications', [
  authenticateToken,
  requireSubscription,
  requireRole(['student', 'government_worker', 'family'])
], async (req, res) => {
  try {
    const { status } = req.query;

    console.log('🔄 [MY-APPLICATIONS DEBUG] User ID:', req.user._id);
    console.log('🔄 [MY-APPLICATIONS DEBUG] Status filter:', status);

    let query = { applicant: req.user._id };
    if (status && status !== 'all') {
      query.status = status;
    }

    console.log('🔄 [MY-APPLICATIONS DEBUG] MongoDB query:', JSON.stringify(query));

    // Find applications without population first
    const rawApplications = await Application.find(query).sort({ appliedAt: -1 });
    console.log('🔄 [MY-APPLICATIONS DEBUG] Raw applications found (before populate):', rawApplications.length);
    
    if (rawApplications.length > 0) {
      console.log('🔄 [MY-APPLICATIONS DEBUG] First raw application:', JSON.stringify(rawApplications[0], null, 2));
    }

    // Now populate and get full data
    const applications = await Application.find(query)
      .populate('propertyId', 'title rentPrice address photos availability totalRooms availableRooms')
      .populate('property', 'title rentPrice address photos availability totalRooms availableRooms')
      .populate('landlordId', 'name phone email')
      .sort({ appliedAt: -1 });

    console.log('🔄 [MY-APPLICATIONS DEBUG] Applications after populate:', applications.length);
    
    if (applications.length > 0) {
      console.log('🔄 [MY-APPLICATIONS DEBUG] First populated application:', {
        _id: applications[0]._id,
        propertyId: applications[0].propertyId,
        property: applications[0].property,
        landlordId: applications[0].landlordId,
        status: applications[0].status,
        propertyTitle: applications[0].propertyTitle,
        additionalInfo: applications[0].additionalInfo
      });
    }

    // Transform data to match frontend expectations
    const transformedApplications = applications.map(app => {
      const propertyData = app.property || app.propertyId;
      
      return {
        _id: app._id,
        status: app.status,
        message: app.additionalInfo || app.message,
        appliedAt: app.appliedAt,
        reviewedAt: app.reviewedAt,
        reviewNotes: app.reviewNotes,
        moveInDate: app.moveInDate,
        duration: app.duration,
        occupation: app.occupation,
        monthlyIncome: app.monthlyIncome,
        additionalInfo: app.additionalInfo,
        property: {
          _id: propertyData?._id,
          title: app.propertyTitle || propertyData?.title,
          rentPrice: propertyData?.rentPrice,
          address: propertyData?.address || {},
          photos: propertyData?.photos || [],
          availability: propertyData?.availability,
          totalRooms: propertyData?.totalRooms || 1,
          availableRooms: propertyData?.availableRooms || 0,
          occupiedRooms: propertyData?.occupiedRooms || 0,
          owner: {
            _id: app.landlordId?._id,
            name: app.landlordId?.name,
            phone: app.landlordId?.phone,
            email: app.landlordId?.email
          }
        }
      };
    });

    console.log('🔄 [MY-APPLICATIONS DEBUG] Final transformed applications:', transformedApplications.length);
    console.log('🔄 [MY-APPLICATIONS DEBUG] Response being sent:', JSON.stringify(transformedApplications, null, 2));

    res.json(transformedApplications);

  } catch (error) {
    console.error('❌ [MY-APPLICATIONS ERROR] Tenant applications fetch error:', error);
    res.json([]);
  }
});

// Withdraw application
router.patch('/:applicationId/withdraw', [
  authenticateToken,
  requireSubscription,
  requireRole(['student', 'government_worker', 'family'])
], async (req, res) => {
  try {
    const { applicationId } = req.params;

    const application = await Application.findOne({
      _id: applicationId,
      applicant: req.user._id
    });

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ message: 'Cannot withdraw a processed application' });
    }

    application.status = 'withdrawn';
    await application.save();

    // Get the property reference (could be property or propertyId)
    const propertyId = application.property || application.propertyId;
    
    // Remove from property's interestedUsers
    await Property.updateOne(
      { _id: propertyId },
      { $pull: { interestedUsers: { applicationId: applicationId } } }
    );

    res.json({ message: 'Application withdrawn successfully' });

  } catch (error) {
    console.error('Application withdrawal error:', error);
    res.status(500).json({ message: 'Error withdrawing application' });
  }
});

// NEW: Route to check if user can re-apply to a property
router.get('/:propertyId/can-apply', [
  authenticateToken,
  requireSubscription,
  requireRole(['student', 'government_worker', 'family'])
], async (req, res) => {
  try {
    const { propertyId } = req.params;

    const property = await Property.findById(propertyId);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // Check if property has available rooms
    if (property.availableRooms <= 0) {
      return res.json({ canApply: false, reason: 'No available rooms' });
    }

    // Check user's existing applications for this property
    const existingApplications = await Application.find({
      $or: [
        { property: propertyId, applicant: req.user._id },
        { propertyId: propertyId, applicant: req.user._id }
      ]
    });

    const pendingApplication = existingApplications.find(app => app.status === 'pending');
    if (pendingApplication) {
      return res.json({ canApply: false, reason: 'Pending application exists' });
    }

    // User can apply if no pending application and rooms are available
    res.json({ canApply: true });

  } catch (error) {
    console.error('Can-apply check error:', error);
    res.status(500).json({ message: 'Error checking application eligibility' });
  }
});

// Add this temporary debug route to your applications.js file (before module.exports)
router.get('/debug/all-applications', async (req, res) => {
  try {
    console.log('🔍 [DEBUG] Fetching ALL applications from database...');
    
    const allApplications = await Application.find({})
      .populate('applicant', 'name email')
      .populate('property', 'title owner totalRooms availableRooms')
      .populate('propertyId', 'title owner totalRooms availableRooms')
      .populate('landlordId', 'name email');

    console.log('📋 [DEBUG] ALL APPLICATIONS IN DATABASE:');
    allApplications.forEach((app, index) => {
      console.log(`--- Application ${index + 1} ---`);
      console.log(`ID: ${app._id}`);
      console.log(`Status: ${app.status}`);
      console.log(`Applicant: ${app.applicant?.name} (${app.applicant?._id})`);
      console.log(`Property (old field): ${app.property?.title} (${app.property?._id}) - Rooms: ${app.property?.availableRooms}/${app.property?.totalRooms}`);
      console.log(`PropertyId (new field): ${app.propertyId?.title} (${app.propertyId?._id}) - Rooms: ${app.propertyId?.availableRooms}/${app.propertyId?.totalRooms}`);
      console.log(`LandlordId: ${app.landlordId?.name} (${app.landlordId?._id})`);
      console.log(`Property Title from app: ${app.propertyTitle}`);
      console.log('-------------------');
    });

    // Also check the specific landlord's properties
    const landlordId = '68b8082b0df082f6e5d59508'; // From your logs
    const landlordProperties = await Property.find({ owner: landlordId });
    console.log('🏠 [DEBUG] LANDLORD PROPERTIES:');
    landlordProperties.forEach(prop => {
      console.log(`Property: ${prop.title} (${prop._id}) - Owner: ${prop.owner} - Rooms: ${prop.availableRooms}/${prop.totalRooms} - Status: ${prop.availability}`);
    });

    res.json({
      totalApplications: allApplications.length,
      applications: allApplications,
      landlordProperties: landlordProperties
    });

  } catch (error) {
    console.error('❌ [DEBUG ERROR]', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

// Secure route to download applicant's ID proof (landlord-only, must own property)
router.get('/:applicationId/id-proof/download', [
  authenticateToken,
  requireSubscription,
  requireRole(['landlord'])
], async (req, res) => {
  try {
    const { applicationId } = req.params;

    const application = await Application.findById(applicationId)
      .populate('applicant', 'idProofDocument')
      .populate('property')
      .populate('propertyId');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    const propertyRef = application.property || application.propertyId;

    // Verify landlord owns the property
    if (!propertyRef || propertyRef.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized to download this document' });
    }

    const rawPath = application.applicant?.idProofDocument;
    if (!rawPath) {
      return res.status(404).json({ message: 'Applicant has not uploaded an ID document' });
    }

    const path = require('path');
    const fs = require('fs');

    // Resolve to a safe absolute file path under uploads/documents
    let filePath = null;
    const uploadsDir = path.join(process.cwd(), 'uploads', 'documents');

    if (rawPath.startsWith('/')) {
      // remove leading slash and create absolute path
      const normalized = path.normalize(rawPath.replace(/^\/+/, ''));
      filePath = path.join(process.cwd(), normalized);
    } else {
      filePath = path.join(uploadsDir, path.basename(rawPath));
    }

    // Ensure the resolved path is inside the uploads documents directory
    const normalizedUploadsDir = path.normalize(uploadsDir) + path.sep;
    const normalizedFilePath = path.normalize(filePath);
    if (!normalizedFilePath.startsWith(normalizedUploadsDir)) {
      return res.status(400).json({ message: 'Invalid file path' });
    }

    if (!fs.existsSync(normalizedFilePath)) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Only record downloads when client explicitly asks for a record (query `?record=true`)
    // This avoids double-logging when the same endpoint is used to preview a blob.
    if (String(req.query.record) === 'true') {
      application.downloadLogs = application.downloadLogs || [];
      application.downloadLogs.push({ by: req.user._id, at: new Date() });
      await application.save();
    }

    // Stream file as attachment
    return res.download(normalizedFilePath, path.basename(normalizedFilePath));

  } catch (error) {
    console.error('ID proof download error:', error);
    res.status(500).json({ message: 'Error downloading ID proof' });
  }
});