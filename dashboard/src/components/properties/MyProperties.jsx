import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';
import PropertyCard from './PropertyCard';
import PropertyModal from './PropertyModal';
import EditPropertyModal from './EditPropertyModal';

const MyProperties = () => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingProperty, setEditingProperty] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const { user, token, isAuthenticated, authAxios } = useAuth();

  // Fetch landlord's properties
  const fetchMyProperties = async () => {
    try {
      console.log('🔐 [DEBUG] Token from useAuth:', token ? `${token.substring(0, 20)}...` : 'NO TOKEN');
      console.log('🔐 [DEBUG] User from useAuth:', user);
      console.log('🔐 [DEBUG] Is authenticated:', isAuthenticated);
      
      if (!token) {
        toast.error('No authentication token found. Please log in again.');
        setLoading(false);
        return;
      }
      // Use authAxios (centralized auth headers + baseURL)
      const response = await authAxios.get('/properties/my-properties');
      
      console.log('🔐 [DEBUG] Response status:', response.status);
      
      // authAxios resolves with data in response.data
      if (response && response.data) {
        console.log('🔐 [DEBUG] Properties fetched successfully:', response.data.length, 'properties');
        setProperties(response.data);
      } else {
        // unexpected response
        console.log('🔐 [DEBUG] Unexpected response:', response);
        
        if (response.status === 403) {
          toast.error('Access forbidden. Please check your subscription status or contact support.');
        } else if (response.status === 401) {
          toast.error('Authentication failed. Please log in again.');
        } else {
          toast.error('Failed to fetch properties');
        }
      }
    } catch (error) {
      // show a helpful fallback so the area doesn't go blank
      console.error('MyProperties fetch error:', error);
      toast.error('Error fetching properties — check console for details');
      console.error('🔐 [DEBUG] Network error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Handle view details
  const handleViewDetails = (property) => {
    console.log('🔍 View details for property:', property._id);
    setSelectedProperty(property);
    setShowModal(true);
  };

  // Handle show interest in modal
  const handleShowInterest = (property) => {
    toast.success(`Interest expressed in: ${property.title}`);
  };

  // Handle edit property
  const handleEditProperty = (property) => {
    setEditingProperty(property);
    setShowEditModal(true);
  };

  // Handle property update
  const handlePropertyUpdate = (updatedProperty) => {
    setProperties(properties.map(prop => 
      prop._id === updatedProperty._id ? updatedProperty : prop
    ));
    toast.success('Property updated successfully!');
  };

  // ADD THIS FUNCTION - Handle status update
  const handleStatusUpdate = (updatedProperty) => {
    setProperties(properties.map(prop => 
      prop._id === updatedProperty._id ? updatedProperty : prop
    ));
    // Toast is already shown in PropertyCard
  };

  // Delete property function
  const deleteProperty = async (propertyId) => {
    if (!window.confirm('Are you sure you want to delete this property? This action cannot be undone.')) {
      return;
    }

    setDeletingId(propertyId);
    try {
      const response = await fetch(`http://localhost:5001/api/properties/${propertyId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        toast.success('Property deleted successfully');
        setProperties(properties.filter(property => property._id !== propertyId));
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to delete property');
      }
    } catch (error) {
      toast.error('Error deleting property');
      console.error('Error:', error);
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    if (token && isAuthenticated) {
      fetchMyProperties();
    } else {
      setLoading(false);
    }
  }, [token, isAuthenticated]);

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">My Properties</h2>
        <div className="flex justify-center items-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">My Properties</h2>
        <div className="flex items-center space-x-4">
          {/* Status Summary */}
          <div className="flex space-x-2 text-sm">
            <span className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-1"></div>
              Available: {properties.filter(p => p.availability === 'available').length}
            </span>
            <span className="flex items-center">
              <div className="w-2 h-2 bg-blue-500 rounded-full mr-1"></div>
              Rented: {properties.filter(p => p.availability === 'rented').length}
            </span>
            <span className="flex items-center">
              <div className="w-2 h-2 bg-yellow-500 rounded-full mr-1"></div>
              Maintenance: {properties.filter(p => p.availability === 'maintenance').length}
            </span>
          </div>
          <span className="text-sm text-gray-500">
            {properties.length} propert{properties.length === 1 ? 'y' : 'ies'}
          </span>
        </div>
      </div>

      {properties.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-400 text-6xl mb-4">🏠</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No properties yet</h3>
          <p className="text-gray-500 mb-4">Start by adding your first property to rent out.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((property) => (
            <PropertyCard 
              key={property._id} 
              property={property} 
              onDelete={deleteProperty}
              isDeleting={deletingId === property._id}
              showDeleteButton={true}
              onViewDetails={handleViewDetails}
              onEdit={handleEditProperty}
              showEditButton={true}
              onStatusUpdate={handleStatusUpdate} // ADD THIS PROP
              showStatusDropdown={true} // ENABLE STATUS DROPDOWN FOR LANDLORDS
            />
          ))}
        </div>
      )}

      {/* View Details Modal */}
      {showModal && selectedProperty && (
        <PropertyModal
          property={selectedProperty}
          onClose={() => {
            setShowModal(false);
            setSelectedProperty(null);
          }}
          onShowInterest={handleShowInterest}
          onEdit={handleEditProperty} // ADD THIS PROP
    showEditButton={true} // ADD THIS PROP
        />
      )}

      {/* Edit Modal */}
      {showEditModal && editingProperty && (
        <EditPropertyModal
          property={editingProperty}
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setEditingProperty(null);
          }}
          onUpdate={handlePropertyUpdate}
        />
      )}
    </div>
  );
};

export default MyProperties;