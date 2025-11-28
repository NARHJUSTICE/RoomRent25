import React, { useState } from 'react';
import { MapPin, Bed, Bath, DollarSign, Calendar, Heart, Play, Trash2, Edit, Users, Utensils } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';

const PropertyCard = ({ 
  property, 
  onViewDetails, 
  onShowInterest, 
  onDelete,
  onEdit,
  onStatusUpdate,
  isDeleting = false,
  showDeleteButton = false,
  showEditButton = false,
  showStatusDropdown = false,
  showOwnerInfo = false 
}) => {
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const { token } = useAuth();

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(price);
  };

  // NEW: Get gender preference display text and color
  const getGenderPreferenceInfo = () => {
    switch (property.genderPreference) {
      case 'male':
        return { text: 'Male Only', color: 'bg-blue-100 text-blue-800' };
      case 'female':
        return { text: 'Female Only', color: 'bg-pink-100 text-pink-800' };
      case 'both':
        return { text: 'Both Welcome', color: 'bg-purple-100 text-purple-800' };
      default:
        return { text: 'Both Welcome', color: 'bg-gray-100 text-gray-800' };
    }
  };

  // NEW: Get vegetarian preference display text and color
  const getVegetarianPreferenceInfo = () => {
    switch (property.vegetarianPreference) {
      case 'vegetarian':
        return { text: 'Vegetarian Only', color: 'bg-green-100 text-green-800' };
      case 'non-vegetarian-exceptions':
        return { text: 'Non-Veg with Exceptions', color: 'bg-orange-100 text-orange-800' };
      case 'both':
      default:
        return { text: 'Veg & Non-Veg', color: 'bg-teal-100 text-teal-800' };
    }
  };

  // Function to check if a file is a video - WITH NULL SAFETY
  const isVideoFile = (filename) => {
    if (!filename) return false;
    const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.wmv'];
    return videoExtensions.some(ext => filename.toLowerCase().includes(ext));
  };

  // Function to check if a file is an image - WITH NULL SAFETY
  const isImageFile = (filename) => {
    if (!filename) return false;
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
    return imageExtensions.some(ext => filename.toLowerCase().includes(ext));
  };

  // Function to construct full media URL
  const getImageUrl = (filename) => {
    if (!filename) return '';
    return `http://localhost:5001/uploads/properties/${filename}`;
  };

  // Find the first image in the photos array - WITH NULL SAFETY
  const getFirstImage = () => {
    if (!property.photos || !Array.isArray(property.photos) || property.photos.length === 0) return null;
    
    // Look for the first image file (skip videos and null values)
    const firstImage = property.photos.find(photo => photo && isImageFile(photo));
    return firstImage || null;
  };

  // Check if first media is video (for badge display) - WITH NULL SAFETY
  const isFirstMediaVideo = () => {
    if (!property.photos || !Array.isArray(property.photos) || property.photos.length === 0) return false;
    return isVideoFile(property.photos[0]);
  };

  // Handle status update WITH DEBUG LOGGING
  const handleStatusUpdate = async (newStatus) => {
    if (!token) {
      toast.error('Authentication token not found');
      return;
    }

    setUpdatingStatus(true);
    try {
      console.log('🔄 [STATUS DEBUG] Updating property status:', {
        propertyId: property._id,
        newStatus: newStatus,
        token: token ? `${token.substring(0, 20)}...` : 'NO TOKEN',
        url: `http://localhost:5001/api/properties/${property._id}/status`
      });
      
      const response = await axios.patch(
        `http://localhost:5001/api/properties/${property._id}/status`,
        { status: newStatus },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('✅ [STATUS DEBUG] Status updated successfully:', response.data);
      toast.success(`Property status updated to ${newStatus}`);
      
      // Call the parent callback if provided
      if (onStatusUpdate) {
        onStatusUpdate(response.data.property);
      }
    } catch (error) {
      console.error('❌ [STATUS DEBUG] Status update error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        statusText: error.response?.statusText,
        url: error.config?.url
      });
      
      if (error.response?.status === 404) {
        toast.error('Status update endpoint not found. Please check backend routes.');
      } else if (error.response?.status === 403) {
        toast.error('Access forbidden. You may not own this property.');
      } else if (error.response?.status === 401) {
        toast.error('Authentication failed. Please log in again.');
      } else if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error('Failed to update status. Please try again.');
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Get status badge color
  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-200' };
      case 'rented':
        return { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-200' };
      case 'maintenance':
        return { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-200' };
      default:
        return { bg: 'bg-gray-100', text: 'text-gray-800', border: 'border-gray-200' };
    }
  };

  // Get status display text
  const getStatusText = (status) => {
    switch (status) {
      case 'available':
        return 'Available';
      case 'rented':
        return 'Rented';
      case 'maintenance':
        return 'Under Maintenance';
      default:
        return status;
    }
  };

  const firstImage = getFirstImage();
  const hasMedia = property.photos && Array.isArray(property.photos) && property.photos.length > 0;
  const showVideoBadge = isFirstMediaVideo();
  const statusColors = getStatusColor(property.availability);
  
  // NEW: Get preference info
  const genderInfo = getGenderPreferenceInfo();
  const vegetarianInfo = getVegetarianPreferenceInfo();

  // Handle delete button click
  const handleDeleteClick = (e) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(property._id);
    }
  };

  // Handle edit button click
  const handleEditClick = (e) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit(property);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
      {/* Property Image */}
      <div className="relative h-48 bg-gray-200">
        {firstImage ? (
          <img
            src={getImageUrl(firstImage)}
            alt={property.title}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI2YzZjNmMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBkeT0iMC4zNWVtIiBmb250LWZhbWlseT0ic2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iIzk5OSI+Tm8gSW1hZ2U8L3RleHQ+PC9zdmc+';
            }}
          />
        ) : hasMedia ? (
          // Show video thumbnail if only videos exist
          <div className="w-full h-full bg-gray-800 flex items-center justify-center">
            <div className="text-center text-white">
              <Play className="w-12 h-12 mx-auto mb-2" />
              <p className="text-sm">Video Available</p>
            </div>
          </div>
        ) : (
          // Show "No Image" only if no media exists
          <div className="w-full h-full flex items-center justify-center text-gray-400">
            No Image Available
          </div>
        )}
        
        {/* Status Badge */}
        <div className="absolute top-2 right-2">
          {showStatusDropdown ? (
            // Status Dropdown for landlords
            <select
              value={property.availability}
              onChange={(e) => handleStatusUpdate(e.target.value)}
              disabled={updatingStatus}
              className={`px-2 py-1 rounded text-xs font-medium border ${statusColors.bg} ${statusColors.text} ${statusColors.border} focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer ${
                updatingStatus ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <option value="available">Available</option>
              <option value="rented">Rented</option>
              <option value="maintenance">Maintenance</option>
            </select>
          ) : (
            // Static status badge for tenants
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors.bg} ${statusColors.text}`}>
              {getStatusText(property.availability)}
            </span>
          )}
        </div>

        {/* NEW: Gender Preference Badge */}
        <div className="absolute top-2 left-2">
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${genderInfo.color} flex items-center`}>
            <Users className="w-3 h-3 mr-1" />
            {genderInfo.text}
          </span>
        </div>

        {/* NEW: Vegetarian Preference Badge */}
        <div className="absolute top-10 left-2">
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${vegetarianInfo.color} flex items-center`}>
            <Utensils className="w-3 h-3 mr-1" />
            {vegetarianInfo.text}
          </span>
        </div>

        {/* Delete Button - Only show when enabled */}
        {showDeleteButton && (
          <div className="absolute bottom-2 right-2">
            <button
              onClick={handleDeleteClick}
              disabled={isDeleting}
              className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isDeleting 
                  ? 'bg-gray-400 cursor-not-allowed text-white' 
                  : 'bg-red-600 hover:bg-red-700 text-white'
              }`}
            >
              {isDeleting ? (
                <>
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1"></div>
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-3 h-3 mr-1" />
                  Delete
                </>
              )}
            </button>
          </div>
        )}

        {/* Edit Button */}
        {showEditButton && (
          <div className={`absolute ${showDeleteButton ? 'bottom-16' : 'bottom-2'} right-2`}>
            <button
              onClick={handleEditClick}
              className="flex items-center px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-medium transition-colors"
            >
              <Edit className="w-3 h-3 mr-1" />
              Edit
            </button>
          </div>
        )}

        {/* Video Badge - Show if first media is video but we found an image */}
        {showVideoBadge && firstImage && (
          <div className={`absolute ${
            showDeleteButton || showEditButton ? 'bottom-28' : 'bottom-10'
          } right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-xs flex items-center`}>
            <Play className="w-3 h-3 mr-1" />
            +Video
          </div>
        )}

        {/* Media Count Badge */}
        {hasMedia && (
          <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-xs">
            {property.photos.filter(photo => photo).length} {property.photos.filter(photo => photo).length === 1 ? 'media' : 'media'}
          </div>
        )}
      </div>

      {/* TEMPORARILY DISABLED MAP SECTION - WILL FIX LATER */}
      <div className="p-4 border-t bg-gray-50 text-center text-gray-500 text-sm">
        <MapPin className="w-4 h-4 mx-auto mb-1" />
        Location map temporarily unavailable
      </div>

      {/* Property Details */}
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-semibold text-gray-900 truncate">{property.title}</h3>
          <div className="flex items-center text-green-600 font-bold">
            <DollarSign className="w-4 h-4" />
            <span>{formatPrice(property.rentPrice)}/month</span>
          </div>
        </div>

        <div className="flex items-center text-gray-600 mb-2">
          <MapPin className="w-4 h-4 mr-1" />
          <span className="text-sm truncate">
            {property.address?.street}, {property.address?.city}
          </span>
        </div>

        <div className="flex items-center space-x-4 text-gray-600 mb-3">
          <div className="flex items-center">
            <Bed className="w-4 h-4 mr-1" />
            <span className="text-sm">{property.bedrooms} beds</span>
          </div>
          <div className="flex items-center">
            <Bath className="w-4 h-4 mr-1" />
            <span className="text-sm">{property.bathrooms} baths</span>
          </div>
          <div className="flex items-center">
            <span className="text-sm capitalize">{property.propertyType}</span>
          </div>
        </div>

        {/* NEW: Show vegetarian exceptions if they exist */}
        {property.vegetarianPreference === 'non-vegetarian-exceptions' && property.vegetarianExceptions && (
          <div className="mb-3">
            <p className="text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded border border-orange-200">
              <strong>Non-Veg Rules:</strong> {property.vegetarianExceptions}
            </p>
          </div>
        )}

        {showOwnerInfo && property.owner && (
          <div className="border-t pt-3 mb-3">
            <p className="text-sm text-gray-600">
              Owner: <span className="font-medium">{property.owner.name}</span>
            </p>
            <p className="text-sm text-gray-600">
              Contact: <span className="font-medium">{property.owner.phone}</span>
            </p>
          </div>
        )}

        <div className="flex space-x-2">
          <button
            onClick={() => onViewDetails(property)}
            className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
          >
            View Details
          </button>
          {!showOwnerInfo && onShowInterest && (
            <button
              onClick={() => onShowInterest(property)}
              className="flex items-center justify-center bg-gray-100 text-gray-700 py-2 px-3 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Heart className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Status Update Loading Indicator */}
        {updatingStatus && (
          <div className="mt-2 text-center">
            <div className="inline-flex items-center text-sm text-blue-600">
              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600 mr-2"></div>
              Updating status...
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PropertyCard;