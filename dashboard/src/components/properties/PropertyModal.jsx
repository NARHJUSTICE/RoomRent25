import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, MapPin, Bed, Bath, DollarSign, Heart, Phone, Mail, Calendar, Play, Image, Edit, Users, Utensils, Home, AlertCircle, Upload } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import axios from 'axios';
// React-Leaflet map components
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import toast from 'react-hot-toast';

// ID Proof Required Modal Component
const IDProofRequiredModal = ({ onClose, onUpload }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-xl max-w-md w-full p-6">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-yellow-100 mb-4">
            <AlertCircle className="h-8 w-8 text-yellow-600" />
          </div>
          
          <h3 className="text-xl font-bold text-gray-900 mb-2">ID Proof Required</h3>
          
          <p className="text-gray-600 mb-6">
            Before you can apply for properties, you need to upload a valid ID proof document. 
            This helps us verify your identity and builds trust with landlords.
          </p>

          <div className="bg-blue-50 rounded-lg p-4 mb-6 text-left">
            <h4 className="font-medium text-blue-800 mb-2">Accepted Documents:</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Passport</li>
              <li>• Driver's License</li>
              <li>• National ID Card</li>
              <li>• Student ID (for students)</li>
              <li>• Government ID (for government workers)</li>
            </ul>
          </div>

          <div className="flex space-x-3">
            <button
              onClick={onUpload}
              className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center justify-center"
            >
              <Upload className="w-5 h-5 mr-2" />
              Upload ID Proof
            </button>
            <button
              onClick={onClose}
              className="flex-1 bg-gray-200 text-gray-800 py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            >
              Later
            </button>
          </div>

          <p className="text-xs text-gray-500 mt-4">
            Your document will be stored securely and only shared with landlords when you apply for properties.
          </p>
        </div>
      </div>
    </div>
  );
};

// Separate ApplicationForm component to prevent re-renders
const ApplicationForm = ({ 
  property, 
  onClose, 
  onSubmit, 
  applicationForm, 
  onApplicationFormChange, 
  loading, 
  error, 
  success 
}) => {
  const getMinimumDate = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(price);
  };

  // Get room availability text
  const getRoomAvailabilityText = () => {
    const totalRooms = property?.totalRooms || 1;
    const availableRooms = property?.availableRooms || 0;
    
    if (totalRooms === 1) {
      return 'Single room property';
    } else {
      return `${availableRooms} of ${totalRooms} rooms available`;
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-2xl font-bold text-gray-900">Submit Application</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {/* Property Summary */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-semibold text-gray-900">{property?.title}</h3>
            <p className="text-sm text-gray-600">{property?.address?.street}, {property?.address?.city}</p>
            <p className="text-green-600 font-semibold">{formatPrice(property?.rentPrice || 0)}/month</p>
            
            {/* Room Availability in Application Form */}
            <div className="mt-2 flex items-center text-sm text-blue-600">
              <Home className="w-4 h-4 mr-1" />
              <span>{getRoomAvailabilityText()}</span>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-green-100 border border-green-300 text-green-700 rounded-lg">
              Application submitted successfully! Redirecting...
            </div>
          )}

          <div className="space-y-4">
            {/* Move-in Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Move-in Date *
              </label>
              <input
                type="date"
                name="moveInDate"
                value={applicationForm.moveInDate}
                onChange={onApplicationFormChange}
                min={getMinimumDate()}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            {/* Rental Duration */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Rental Duration *
              </label>
              <select
                name="duration"
                value={applicationForm.duration}
                onChange={onApplicationFormChange}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              >
                <option value="">Select Duration</option>
                <option value="3 months">3 Months</option>
                <option value="6 months">6 Months</option>
                <option value="1 year">1 Year</option>
                <option value="2 years">2 Years</option>
                <option value="Flexible">Flexible</option>
              </select>
            </div>

            {/* Occupation */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Occupation *
              </label>
              <input
                type="text"
                name="occupation"
                value={applicationForm.occupation}
                onChange={onApplicationFormChange}
                placeholder="e.g., Software Engineer, Student, etc."
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            {/* Monthly Income */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Monthly Income ($) *
              </label>
              <input
                type="number"
                name="monthlyIncome"
                value={applicationForm.monthlyIncome}
                onChange={onApplicationFormChange}
                placeholder="0.00"
                min="0"
                step="0.01"
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            {/* Additional Information */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Additional Information
              </label>
              <textarea
                name="additionalInfo"
                value={applicationForm.additionalInfo}
                onChange={onApplicationFormChange}
                rows="3"
                placeholder="Tell the landlord about yourself, why you're interested in this property, any special requirements, etc."
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Terms Agreement */}
            <div className="flex items-start space-x-2">
              <input
                type="checkbox"
                id="agreeToTerms"
                name="agreeToTerms"
                checked={applicationForm.agreeToTerms}
                onChange={onApplicationFormChange}
                className="mt-1 rounded focus:ring-blue-500"
                required
              />
              <label htmlFor="agreeToTerms" className="text-sm text-gray-700">
                I agree to the terms and conditions and confirm that the information provided is accurate.
              </label>
            </div>
          </div>

          <div className="flex space-x-3 mt-6">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              onClick={onSubmit}
              disabled={loading || success}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:bg-blue-400 disabled:cursor-not-allowed"
            >
              {loading ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const PropertyModal = ({ property, onClose, onShowInterest, onEdit, showEditButton = false }) => {
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [showApplicationForm, setShowApplicationForm] = useState(false);
  const [showIDProofModal, setShowIDProofModal] = useState(false);
  const [applicationForm, setApplicationForm] = useState({
    moveInDate: '',
    duration: '',
    occupation: '',
    monthlyIncome: '',
    additionalInfo: '',
    agreeToTerms: false
  });
  const [applicationLoading, setApplicationLoading] = useState(false);
  const [applicationError, setApplicationError] = useState('');
  const [applicationSuccess, setApplicationSuccess] = useState(false);
  const [hasExistingApplication, setHasExistingApplication] = useState(false);
  const [hasIDProof, setHasIDProof] = useState(false); // Track ID proof status locally
  
  const videoRef = useRef(null);
  const { user, token, authAxios, updateUser } = useAuth();

  // FIX: Check ID proof status whenever modal opens or user changes
  useEffect(() => {
    const checkIDProof = async () => {
      if (!user || !token) {
        setHasIDProof(false);
        return;
      }

      // First check from context
      if (user?.idProofDocument) {
        console.log('✅ [ID CHECK] ID proof found in context');
        setHasIDProof(true);
        return;
      }

      // If not in context, fetch fresh user data
      try {
        console.log('🔍 [ID CHECK] Fetching fresh user data...');
        const response = await authAxios.get('/auth/me');
        const freshUser = response.data.user;
        
        if (freshUser?.idProofDocument) {
          console.log('✅ [ID CHECK] ID proof found in fresh data');
          // Update context with the fresh data
          updateUser(freshUser);
          setHasIDProof(true);
        } else {
          console.log('❌ [ID CHECK] No ID proof found');
          setHasIDProof(false);
        }
      } catch (error) {
        console.error('❌ [ID CHECK] Error fetching user:', error);
        setHasIDProof(false);
      }
    };

    checkIDProof();
  }, [user, token, authAxios, updateUser]);

  // Get room availability display info
  const getRoomAvailabilityInfo = () => {
    const totalRooms = property?.totalRooms || 1;
    const availableRooms = property?.availableRooms || 0;
    const occupiedRooms = property?.occupiedRooms || 0;

    if (totalRooms === 1) {
      return {
        text: 'Single room',
        badgeColor: availableRooms > 0 ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800',
        progressColor: 'bg-green-500'
      };
    } else {
      const availabilityText = `${availableRooms} of ${totalRooms} rooms available`;
      let badgeColor = 'bg-green-100 text-green-800';
      
      if (availableRooms === 0) {
        badgeColor = 'bg-blue-100 text-blue-800';
      } else if (availableRooms < totalRooms / 2) {
        badgeColor = 'bg-orange-100 text-orange-800';
      }
      
      return {
        text: availabilityText,
        badgeColor,
        progressColor: availableRooms === 0 ? 'bg-blue-500' : 'bg-green-500',
        progressValue: ((occupiedRooms / totalRooms) * 100)
      };
    }
  };

  // Get enhanced availability status with room context
  const getEnhancedAvailabilityStatus = () => {
    const totalRooms = property?.totalRooms || 1;
    const availableRooms = property?.availableRooms || 0;
    
    if (property?.availability === 'maintenance') {
      return { text: 'Under Maintenance', color: 'bg-yellow-100 text-yellow-800' };
    }
    
    if (availableRooms === 0) {
      return { 
        text: totalRooms === 1 ? 'Rented' : 'All Rooms Rented', 
        color: 'bg-blue-100 text-blue-800' 
      };
    }
    
    if (totalRooms === 1) {
      return { text: 'Available', color: 'bg-green-100 text-green-800' };
    } else {
      return { 
        text: `${availableRooms} Room${availableRooms > 1 ? 's' : ''} Available`, 
        color: 'bg-green-100 text-green-800' 
      };
    }
  };

  // Get gender preference display text and color
  const getGenderPreferenceInfo = () => {
    switch (property?.genderPreference) {
      case 'male':
        return { text: 'Male Only', color: 'bg-blue-100 text-blue-800 border-blue-200' };
      case 'female':
        return { text: 'Female Only', color: 'bg-pink-100 text-pink-800 border-pink-200' };
      case 'both':
        return { text: 'Both Genders Welcome', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      default:
        return { text: 'Both Genders Welcome', color: 'bg-gray-100 text-gray-800 border-gray-200' };
    }
  };

  // Get vegetarian preference display text and color
  const getVegetarianPreferenceInfo = () => {
    switch (property?.vegetarianPreference) {
      case 'vegetarian':
        return { text: 'Vegetarian Only', color: 'bg-green-100 text-green-800 border-green-200' };
      case 'non-vegetarian-exceptions':
        return { text: 'Non-Vegetarian with Exceptions', color: 'bg-orange-100 text-orange-800 border-orange-200' };
      case 'both':
      default:
        return { text: 'Vegetarian & Non-Vegetarian Allowed', color: 'bg-teal-100 text-teal-800 border-teal-200' };
    }
  };

  // Check if user has existing application for this property
  const checkExistingApplication = useCallback(async () => {
    if (!user || !property?._id || !token) return;

    try {
      console.log('🔍 [APPLICATION CHECK] Checking for existing application...');
      const response = await authAxios.get('/applications/my-applications');
      const userApplications = response.data || [];
      
      const existingApp = userApplications.find(app => 
        app.property?._id === property._id || 
        app.propertyId === property._id
      );
      
      console.log('🔍 [APPLICATION CHECK] Existing application found:', !!existingApp);
      setHasExistingApplication(!!existingApp);
    } catch (error) {
      console.error('❌ [APPLICATION CHECK ERROR] Failed to check applications:', error);
      setHasExistingApplication(false);
    }
  }, [user, property?._id, token, authAxios]);

  // Reset form when modal opens
  useEffect(() => {
    if (!showApplicationForm) {
      setApplicationForm({
        moveInDate: '',
        duration: '',
        occupation: '',
        monthlyIncome: '',
        additionalInfo: '',
        agreeToTerms: false
      });
      setApplicationError('');
      setApplicationSuccess(false);
    }
  }, [showApplicationForm]);

  // Check for existing application when property modal opens
  useEffect(() => {
    if (property && user && !isPropertyOwner()) {
      checkExistingApplication();
    }
  }, [property, user, checkExistingApplication]);

  // ADD DEBUG EFFECT
  useEffect(() => {
    console.log('🔍 [FRONTEND DEBUG] PropertyModal opened with property:', property);
    console.log('🔍 [ID PROOF DEBUG] User has ID proof?', hasIDProof);
    if (property) {
      console.log('🔍 [FRONTEND DEBUG] Property room info:', {
        totalRooms: property.totalRooms,
        availableRooms: property.availableRooms,
        occupiedRooms: property.occupiedRooms
      });
    }
  }, [property, hasIDProof]);

  // Reset video when media index changes
  useEffect(() => {
    if (videoRef.current) {
      // Pause and reset current video
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      videoRef.current.load(); // This reloads the video source
    }
  }, [currentMediaIndex]);

  // Function to check if a file is a video
  const isVideoFile = (filename) => {
    if (!filename) return false;
    const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.wmv'];
    return videoExtensions.some(ext => filename.toLowerCase().includes(ext));
  };

  // Function to check if a file is an image
  const isImageFile = (filename) => {
    if (!filename) return false;
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
    return imageExtensions.some(ext => filename.toLowerCase().includes(ext));
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(price);
  };

  // Function to construct full media URL
  const getMediaUrl = (filename) => {
    if (!filename) return '';
    return `http://localhost:5001/uploads/properties/${filename}`;
  };

  // Get all media with proper type detection
  const getAllMedia = () => {
    const photos = property?.photos || [];
    
    const allMedia = photos.map(file => ({
      type: isVideoFile(file) ? 'video' : 'image',
      src: file,
      filename: file
    }));
    
    return allMedia;
  };

  // Check if current user is the property owner
  const isPropertyOwner = () => {
    return user && property && user._id === property.owner?._id;
  };

  // Application form handlers
  const handleApplicationInputChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    
    setApplicationForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  }, []);

  const validateApplicationForm = () => {
    if (!applicationForm.moveInDate) {
      setApplicationError('Please select a move-in date');
      return false;
    }
    if (!applicationForm.duration) {
      setApplicationError('Please select rental duration');
      return false;
    }
    if (!applicationForm.occupation) {
      setApplicationError('Please enter your occupation');
      return false;
    }
    if (!applicationForm.monthlyIncome || applicationForm.monthlyIncome <= 0) {
      setApplicationError('Please enter a valid monthly income');
      return false;
    }
    if (!applicationForm.agreeToTerms) {
      setApplicationError('Please agree to the terms and conditions');
      return false;
    }
    return true;
  };

  // FIXED: Handle Apply Button Click with ID Proof Check
  const handleApplyButtonClick = () => {
    console.log('🔍 [APPLY BUTTON] hasIDProof:', hasIDProof);
    
    // First check if user has ID proof
    if (!hasIDProof) {
      console.log('🔍 [ID CHECK] User has no ID proof, showing prompt');
      setShowIDProofModal(true);
      return;
    }

    // Then check for existing application
    if (hasExistingApplication) {
      toast.error('You have already applied for this property');
      return;
    }

    // If all checks pass, show application form
    setShowApplicationForm(true);
  };

  // FIXED: Handle Upload ID Proof button click
  const handleUploadIDProof = () => {
    setShowIDProofModal(false);
    // Close property modal
    onClose();
    // Navigate to dashboard where ID upload is available
    window.location.href = '/dashboard?tab=profile';
  };

  // Submit application function
  const submitApplication = async () => {
    if (!validateApplicationForm()) return;

    setApplicationLoading(true);
    setApplicationError('');

    try {
      const applicationData = {
        propertyId: property._id,
        propertyTitle: property.title,
        landlordId: property.owner?._id,
        moveInDate: applicationForm.moveInDate,
        duration: applicationForm.duration,
        occupation: applicationForm.occupation,
        monthlyIncome: parseFloat(applicationForm.monthlyIncome),
        additionalInfo: applicationForm.additionalInfo,
        status: 'pending'
      };

      console.log('🔄 [API DEBUG] Submitting application data:', applicationData);

      const response = await authAxios.post('/applications', applicationData);

      console.log('✅ [API SUCCESS] Application submitted:', response.data);

      setApplicationSuccess(true);
      setHasExistingApplication(true);
      
      toast.success('Application submitted successfully!');
      
      setTimeout(() => {
        setShowApplicationForm(false);
        onClose();
      }, 2000);

    } catch (err) {
      console.error('❌ [SUBMISSION ERROR]', err);
      
      const errorMessage = err.response?.data?.message || 'Failed to submit application. Please try again.';
      
      if (err.response?.status === 400 && errorMessage.includes('already applied')) {
        toast.error('You have already applied for this property');
        setHasExistingApplication(true);
      } else {
        toast.error(errorMessage);
      }
      
      setApplicationError(errorMessage);
    } finally {
      setApplicationLoading(false);
    }
  };

  const allMedia = getAllMedia();
  const hasMedia = allMedia.length > 0;
  const currentMedia = hasMedia ? allMedia[currentMediaIndex] : null;

  // Count images and videos for display
  const imageCount = allMedia.filter(media => media.type === 'image').length;
  const videoCount = allMedia.filter(media => media.type === 'video').length;

  // Get preference info
  const genderInfo = getGenderPreferenceInfo();
  const vegetarianInfo = getVegetarianPreferenceInfo();
  
  // Get room availability info
  const roomInfo = getRoomAvailabilityInfo();
  const availabilityStatus = getEnhancedAvailabilityStatus();

  // Function to handle video play when switching to a video
  const handleVideoPlay = () => {
    if (videoRef.current) {
      videoRef.current.play().catch(error => {
        console.log('Video play failed:', error);
      });
    }
  };

  // Function to render the main media display
  const renderMainMedia = () => {
    if (!currentMedia) return null;

    if (currentMedia.type === 'image') {
      return (
        <img
          src={getMediaUrl(currentMedia.src)}
          alt={`${property.title} - ${currentMediaIndex + 1}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            console.error('❌ [IMAGE ERROR] Failed to load image:', e.target.src);
            e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI2YzZjNmMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBkeT0iMC4zNWVtIiBmb250LWZhbWlseT0ic2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iIzk5OSI+Tm8gSW1hZ2U8L3RleHQ+PC9zdmc+';
          }}
        />
      );
    } else if (currentMedia.type === 'video') {
      return (
        <video
          ref={videoRef}
          controls
          className="w-full h-full object-cover"
          onError={(e) => {
            console.error('❌ [VIDEO ERROR] Failed to load video:', e.target.src);
          }}
          onLoadedData={handleVideoPlay}
          preload="auto"
        >
          <source src={getMediaUrl(currentMedia.src)} type="video/mp4" />
          <source src={getMediaUrl(currentMedia.src)} type="video/quicktime" />
          <source src={getMediaUrl(currentMedia.src)} type="video/x-msvideo" />
          Your browser does not support the video tag.
        </video>
      );
    }
  };

  // Function to render thumbnail
  const renderThumbnail = (media, index) => {
    if (media.type === 'image') {
      return (
        <img
          src={getMediaUrl(media.src)}
          alt={`Thumbnail ${index + 1}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            console.error('❌ [THUMBNAIL ERROR] Failed to load image thumbnail:', e.target.src);
            e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjZjNmM2YzIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGR5PSIwLjM1ZW0iIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiBmb250LXNpemU9IjgiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IiM5OTkiPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
          }}
        />
      );
    } else if (media.type === 'video') {
      return (
        <div className="relative w-full h-full bg-gray-800 rounded">
          <div className="w-full h-full flex items-center justify-center">
            <Play className="w-6 h-6 text-white" />
          </div>
          <div className="absolute bottom-1 right-1 bg-black bg-opacity-70 text-white text-xs px-1 rounded">
            MP4
          </div>
        </div>
      );
    }
  };

  // Function to handle thumbnail click with better video handling
  const handleThumbnailClick = (index) => {
    setCurrentMediaIndex(index);
  };

  return (
    <>
      {/* Main Property Modal */}
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex justify-between items-center p-6 border-b">
            <h2 className="text-2xl font-bold text-gray-900">{property?.title || 'Property Details'}</h2>
            <div className="flex items-center space-x-2">
              {/* ADD EDIT BUTTON FOR OWNERS */}
              {isPropertyOwner() && showEditButton && onEdit && (
                <button
                  onClick={() => {
                    onEdit(property);
                    onClose();
                  }}
                  className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  <Edit className="w-4 h-4 mr-1" />
                  Edit
                </button>
              )}
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Left Column - Media */}
              <div>
                {hasMedia ? (
                  <div className="space-y-4">
                    {/* Main Media Display */}
                    <div className="relative h-64 bg-gray-200 rounded-lg overflow-hidden">
                      {renderMainMedia()}
                      {/* Media Type Badge */}
                      {currentMedia && (
                        <div className="absolute top-2 left-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-sm flex items-center">
                          {currentMedia.type === 'image' ? (
                            <Image className="w-3 h-3 mr-1" />
                          ) : (
                            <Play className="w-3 h-3 mr-1" />
                          )}
                          {currentMedia.type.toUpperCase()}
                        </div>
                      )}
                    </div>
                    
                    {/* Thumbnails */}
                    {allMedia.length > 1 && (
                      <div className="flex space-x-2 overflow-x-auto">
                        {allMedia.map((media, index) => (
                          <button
                            key={index}
                            onClick={() => handleThumbnailClick(index)}
                            className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 ${
                              index === currentMediaIndex ? 'border-blue-500' : 'border-gray-200'
                            }`}
                          >
                            {renderThumbnail(media, index)}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Media Count */}
                    <div className="text-sm text-gray-500 text-center">
                      {imageCount} images • {videoCount} videos
                    </div>
                  </div>
                ) : (
                  <div className="h-64 bg-gray-200 rounded-lg flex items-center justify-center">
                    <span className="text-gray-400">No media available</span>
                  </div>
                )}

                {/* Map - React Leaflet */}
                <div className="mt-4 h-40 bg-gray-100 rounded-lg overflow-hidden">
                  {(() => {
                    const coordsFromLocation = property?.location?.coordinates;
                    let lat = NaN;
                    let lon = NaN;

                    if (Array.isArray(coordsFromLocation) && coordsFromLocation.length >= 2) {
                      lon = parseFloat(coordsFromLocation[0]);
                      lat = parseFloat(coordsFromLocation[1]);
                    } else if (property?.latitude && property?.longitude) {
                      lat = parseFloat(property.latitude);
                      lon = parseFloat(property.longitude);
                    } else if (property?.lat && property?.lon) {
                      lat = parseFloat(property.lat);
                      lon = parseFloat(property.lon);
                    }

                    const validCoords = Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;

                    if (!validCoords) {
                      return (
                        <div className="w-full h-full flex items-center justify-center p-4 text-center text-gray-500">
                          <MapPin className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                          <div>
                            <div className="font-medium">Location data unavailable</div>
                            <div className="text-xs mt-1">No valid coordinates found for this property</div>
                          </div>
                        </div>
                      );
                    }

                    const center = [lat, lon];

                    return (
                      <MapContainer
                        center={center}
                        zoom={15}
                        scrollWheelZoom={false}
                        className="w-full h-full"
                        attributionControl={false}
                      >
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        />

                        <CircleMarker center={center} radius={8} pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 0.9 }}>
                          <Popup>
                            <div className="text-sm">
                              <div className="font-semibold">{property?.title || 'Property'}</div>
                              <div className="text-xs text-gray-600">{property?.address?.street || property?.address?.city || ''}</div>
                            </div>
                          </Popup>
                        </CircleMarker>
                      </MapContainer>
                    );
                  })()}
                </div>
              </div>

              {/* Right Column - Details */}
              <div className="space-y-6">
                {/* ID Proof Warning Banner - Only show if no ID proof */}
                {!hasIDProof && !isPropertyOwner() && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-start">
                      <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 mr-3" />
                      <div>
                        <h3 className="text-sm font-medium text-yellow-800">ID Proof Required</h3>
                        <p className="text-sm text-yellow-700 mt-1">
                          You need to upload your ID proof before applying for properties.
                        </p>
                        <button
                          onClick={() => {
                            onClose();
                            window.location.href = '/dashboard?tab=profile';
                          }}
                          className="mt-2 text-sm text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Upload ID Proof Now →
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Price and Basic Info */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center text-green-600 text-2xl font-bold">
                      <DollarSign className="w-6 h-6" />
                      <span>{formatPrice(property?.rentPrice || 0)}/month</span>
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${availabilityStatus.color}`}>
                        {availabilityStatus.text}
                      </span>
                      {(property?.totalRooms || 1) > 1 && (
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${roomInfo.badgeColor} flex items-center`}>
                          <Home className="w-3 h-3 mr-1" />
                          {roomInfo.text}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-6 text-gray-600">
                    <div className="flex items-center">
                      <Bed className="w-5 h-5 mr-2" />
                      <span>{property?.bedrooms || 0} bedrooms</span>
                    </div>
                    <div className="flex items-center">
                      <Bath className="w-5 h-5 mr-2" />
                      <span>{property?.bathrooms || 0} bathrooms</span>
                    </div>
                    <div className="flex items-center">
                      <Home className="w-5 h-5 mr-2" />
                      <span>{property?.totalRooms || 1} room{property?.totalRooms !== 1 ? 's' : ''}</span>
                    </div>
                  </div>

                  {/* Room occupancy progress bar for multi-room properties */}
                  {(property?.totalRooms || 1) > 1 && (
                    <div className="mt-3">
                      <div className="flex justify-between text-sm text-gray-600 mb-1">
                        <span>Room Occupancy</span>
                        <span>{property?.occupiedRooms || 0} / {property?.totalRooms} occupied</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${roomInfo.progressColor}`}
                          style={{ width: `${roomInfo.progressValue}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Gender and Vegetarian Preferences */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Gender Preference */}
                  <div className={`p-3 rounded-lg border ${genderInfo.color} flex items-center`}>
                    <Users className="w-5 h-5 mr-2" />
                    <div>
                      <p className="text-sm font-medium">Gender Preference</p>
                      <p className="text-sm">{genderInfo.text}</p>
                    </div>
                  </div>

                  {/* Vegetarian Preference */}
                  <div className={`p-3 rounded-lg border ${vegetarianInfo.color} flex items-center`}>
                    <Utensils className="w-5 h-5 mr-2" />
                    <div>
                      <p className="text-sm font-medium">Diet Preference</p>
                      <p className="text-sm">{vegetarianInfo.text}</p>
                    </div>
                  </div>
                </div>

                {/* Vegetarian Exceptions */}
                {property?.vegetarianPreference === 'non-vegetarian-exceptions' && property?.vegetarianExceptions && (
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-orange-800 mb-2 flex items-center">
                      <Utensils className="w-5 h-5 mr-2" />
                      Non-Vegetarian Exceptions
                    </h3>
                    <p className="text-orange-700 leading-relaxed">{property.vegetarianExceptions}</p>
                  </div>
                )}

                {/* Address */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Address</h3>
                  <div className="flex items-start text-gray-600">
                    <MapPin className="w-5 h-5 mr-2 mt-0.5" />
                    <div>
                      <p>{property?.houseNumber || ''} {property?.address?.street || ''}</p>
                      <p>{property?.address?.city || ''}, {property?.address?.region || ''}</p>
                      <p>{property?.address?.postalCode || ''}, {property?.address?.country || ''}</p>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Description</h3>
                  <p className="text-gray-600 leading-relaxed">{property?.description || 'No description available'}</p>
                </div>

                {/* Amenities */}
                {property?.amenities && property.amenities.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Amenities</h3>
                    <div className="flex flex-wrap gap-2">
                      {property.amenities.map((amenity, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                        >
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Owner Information */}
                {property?.owner && (
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Contact Owner</h3>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="font-medium text-gray-900 mb-2">{property.owner.name}</p>
                      <div className="space-y-1">
                        <div className="flex items-center text-gray-600">
                          <Phone className="w-4 h-4 mr-2" />
                          <span>{property.owner.phone}</span>
                        </div>
                        <div className="flex items-center text-gray-600">
                          <Mail className="w-4 h-4 mr-2" />
                          <span>{property.owner.email}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Existing Application Warning */}
                {hasExistingApplication && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-yellow-800">
                          Application Submitted
                        </h3>
                        <div className="mt-2 text-sm text-yellow-700">
                          <p>You have already applied for this property. The landlord will review your application.</p>
                          {(property?.totalRooms || 1) > 1 && (property?.availableRooms || 0) > 0 && (
                            <p className="mt-1 text-yellow-600">
                              <strong>Note:</strong> This is a multi-room property. If your application is rejected but rooms remain available, you can apply again.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex space-x-4">
                  {/* ONLY SHOW APPLY BUTTON FOR NON-OWNERS AND AVAILABLE PROPERTIES */}
                  {!isPropertyOwner() && (property?.availableRooms || 0) > 0 && property?.availability === 'available' && (
                    <button
                      onClick={handleApplyButtonClick}
                      disabled={hasExistingApplication}
                      className={`flex-1 py-3 px-6 rounded-lg transition-colors font-medium flex items-center justify-center ${
                        hasExistingApplication 
                          ? 'bg-gray-400 text-white cursor-not-allowed' 
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      <Heart className="w-5 h-5 mr-2" />
                      {hasExistingApplication ? 'Already Applied' : 'Apply Now'}
                    </button>
                  )}
                  
                  {/* SHOW DIFFERENT BUTTONS FOR UNAVAILABLE PROPERTIES */}
                  {!isPropertyOwner() && ((property?.availableRooms || 0) === 0 || property?.availability !== 'available') && (
                    <button
                      disabled
                      className="flex-1 bg-gray-400 text-white py-3 px-6 rounded-lg font-medium flex items-center justify-center cursor-not-allowed"
                    >
                      <X className="w-5 h-5 mr-2" />
                      {(property?.availableRooms || 0) === 0 ? 'No Rooms Available' : 
                       property?.availability === 'rented' ? 'All Rooms Rented' : 
                       'Under Maintenance'}
                    </button>
                  )}
                  
                  {/* FOR OWNERS, SHOW DIFFERENT BUTTONS */}
                  {isPropertyOwner() && (
                    <button
                      onClick={onClose}
                      className="flex-1 bg-gray-600 text-white py-3 px-6 rounded-lg hover:bg-gray-700 transition-colors font-medium"
                    >
                      Close
                    </button>
                  )}
                  
                  <button
                    onClick={onClose}
                    className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                  >
                    {isPropertyOwner() ? 'Back to Properties' : 'Close'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ID Proof Required Modal */}
      {showIDProofModal && (
        <IDProofRequiredModal
          onClose={() => setShowIDProofModal(false)}
          onUpload={handleUploadIDProof}
        />
      )}

      {/* Application Form Modal */}
      {showApplicationForm && (
        <ApplicationForm
          property={property}
          onClose={() => setShowApplicationForm(false)}
          onSubmit={submitApplication}
          applicationForm={applicationForm}
          onApplicationFormChange={handleApplicationInputChange}
          loading={applicationLoading}
          error={applicationError}
          success={applicationSuccess}
        />
      )}
    </>
  );
};

export default PropertyModal;