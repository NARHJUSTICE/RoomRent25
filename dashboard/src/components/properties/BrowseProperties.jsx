import React, { useState, useEffect } from 'react';
import { Search, Filter, MapPin, DollarSign, Users, Utensils, X } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import PropertyCard from './PropertyCard';
import PropertyModal from './PropertyModal';

const BrowseProperties = () => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [filters, setFilters] = useState({
    propertyType: '',
    minPrice: '',
    maxPrice: '',
    bedrooms: '',
    bathrooms: '',
    city: '',
    status: '',
    genderPreference: '',        // ADDED
    vegetarianPreference: '',    // ADDED
    amenities: []
  });
  const [activeFilters, setActiveFilters] = useState({});
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Available amenities options
  const amenityOptions = [
    'wifi', 'parking', 'air-conditioning', 'heating', 'laundry', 
    'pool', 'gym', 'pet-friendly', 'furnished', 'security'
  ];

  // Fetch properties on component mount
  useEffect(() => {
    fetchProperties();
  }, []);

  // CORRECTED: Move fetchProperties function inside the component
  const fetchProperties = async (filterParams = {}) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      Object.entries(filterParams).forEach(([key, value]) => {
        if (value) {
          if (Array.isArray(value) && value.length > 0) {
            // Handle array values (amenities)
            value.forEach(item => params.append(key, item));
          } else {
            // Handle string values - MAKE SURE ALL FILTERS ARE INCLUDED
            params.append(key, value);
          }
        }
      });

      console.log('🔍 [FRONTEND FILTER DEBUG] Sending filters:', Object.fromEntries(params));
      
      const response = await axios.get(`http://localhost:5001/api/properties?${params.toString()}`);
      const payload = response.data;
      if (Array.isArray(payload)) {
        setProperties(payload);
      } else if (payload && Array.isArray(payload.properties)) {
        setProperties(payload.properties);
      } else {
        console.warn('Unexpected properties response:', payload);
        setProperties([]);
      }
    } catch (error) {
      toast.error('Failed to load properties');
      console.error('Error fetching properties:', error);
      setProperties([]);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (property) => {
    setSelectedProperty(property);
    setShowModal(true);
  };

  const handleShowInterest = async (property) => {
    try {
      await axios.post(`http://localhost:5001/api/properties/${property._id}/interest`);
      toast.success('Interest expressed successfully! The landlord will be notified.');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to express interest';
      toast.error(message);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleAmenityToggle = (amenity) => {
    setFilters(prev => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter(a => a !== amenity)
        : [...prev.amenities, amenity]
    }));
  };

  const handleApplyFilters = () => {
    setActiveFilters(filters);
    fetchProperties(filters);
  };

  const clearFilters = () => {
    const emptyFilters = {
      propertyType: '',
      minPrice: '',
      maxPrice: '',
      bedrooms: '',
      bathrooms: '',
      city: '',
      status: '',
      genderPreference: '',      // ADDED
      vegetarianPreference: '',  // ADDED
      amenities: []
    };
    setFilters(emptyFilters);
    setActiveFilters(emptyFilters);
    fetchProperties(emptyFilters);
  };

  const removeFilter = (filterKey, filterValue = null) => {
    if (filterKey === 'amenities' && filterValue) {
      // Remove specific amenity
      const newAmenities = filters.amenities.filter(a => a !== filterValue);
      const newFilters = { ...filters, amenities: newAmenities };
      setFilters(newFilters);
      setActiveFilters(newFilters);
      fetchProperties(newFilters);
    } else {
      // Remove other filters
      const newFilters = { ...filters, [filterKey]: Array.isArray(filters[filterKey]) ? [] : '' };
      setFilters(newFilters);
      setActiveFilters(newFilters);
      fetchProperties(newFilters);
    }
  };

  // Get active filters count for display
  const getActiveFiltersCount = () => {
    return Object.entries(activeFilters).filter(([key, value]) => {
      if (Array.isArray(value)) return value.length > 0;
      return value !== '';
    }).length;
  };

  // Helper function to get display text for filters
  const getFilterDisplayText = (key, value) => {
    const displayMap = {
      genderPreference: {
        'male': 'Male Only',
        'female': 'Female Only', 
        'both': 'Both Genders'
      },
      vegetarianPreference: {
        'both': 'Veg & Non-Veg',
        'vegetarian': 'Vegetarian Only',
        'non-vegetarian-exceptions': 'Non-Veg with Exceptions'
      },
      propertyType: {
        'apartment': 'Apartment',
        'house': 'House',
        'room': 'Room',
        'studio': 'Studio'
      },
      status: {
        'available': 'Available',
        'rented': 'Rented',
        'maintenance': 'Maintenance'
      }
    };

    if (displayMap[key] && displayMap[key][value]) {
      return `${key === 'genderPreference' ? 'Gender' : key === 'vegetarianPreference' ? 'Diet' : key}: ${displayMap[key][value]}`;
    }

    // Default display
    return `${key}: ${value}`;
  };

  if (loading && properties.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Browse Properties</h1>
          <p className="text-gray-600 mt-1">Find your perfect home</p>
        </div>
      </div>

      {/* Active Filter Tags */}
      {getActiveFiltersCount() > 0 && (
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-gray-700">Active Filters</h3>
            <button
              onClick={clearFilters}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              Clear All
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(activeFilters).map(([key, value]) => {
              if (Array.isArray(value) && value.length > 0) {
                return value.map(amenity => (
                  <span
                    key={`${key}-${amenity}`}
                    className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                  >
                    {amenity.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                    <button
                      onClick={() => removeFilter(key, amenity)}
                      className="ml-1 hover:bg-blue-200 rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ));
              } else if (value !== '') {
                return (
                  <span
                    key={key}
                    className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                  >
                    {getFilterDisplayText(key, value)}
                    <button
                      onClick={() => removeFilter(key)}
                      className="ml-1 hover:bg-blue-200 rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              }
              return null;
            })}
          </div>
        </div>
      )}

      {/* Filters Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <Filter className="w-5 h-5 text-gray-600 mr-2" />
            <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
            {getActiveFiltersCount() > 0 && (
              <span className="ml-2 bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                {getActiveFiltersCount()} active
              </span>
            )}
          </div>
          <button
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium"
          >
            {showAdvancedFilters ? 'Hide Advanced' : 'Show Advanced'}
          </button>
        </div>
        
        {/* Basic Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
          <select
            value={filters.propertyType}
            onChange={(e) => handleFilterChange('propertyType', e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Types</option>
            <option value="apartment">Apartment</option>
            <option value="house">House</option>
            <option value="room">Room</option>
            <option value="studio">Studio</option>
          </select>

          <input
            type="number"
            placeholder="Min Price"
            value={filters.minPrice}
            onChange={(e) => handleFilterChange('minPrice', e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />

          <input
            type="number"
            placeholder="Max Price"
            value={filters.maxPrice}
            onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />

          <select
            value={filters.bedrooms}
            onChange={(e) => handleFilterChange('bedrooms', e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Any Bedrooms</option>
            <option value="1">1 Bedroom</option>
            <option value="2">2 Bedrooms</option>
            <option value="3">3 Bedrooms</option>
            <option value="4">4+ Bedrooms</option>
          </select>

          <input
            type="text"
            placeholder="City"
            value={filters.city}
            onChange={(e) => handleFilterChange('city', e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Advanced Filters */}
        {showAdvancedFilters && (
          <div className="border-t pt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Bathrooms Filter */}
              <select
                value={filters.bathrooms}
                onChange={(e) => handleFilterChange('bathrooms', e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Any Bathrooms</option>
                <option value="1">1 Bathroom</option>
                <option value="2">2 Bathrooms</option>
                <option value="3">3+ Bathrooms</option>
              </select>

              {/* Status Filter */}
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Any Status</option>
                <option value="available">Available</option>
                <option value="rented">Rented</option>
                <option value="maintenance">Maintenance</option>
              </select>

              {/* NEW: Gender Preference Filter */}
              <select
                value={filters.genderPreference}
                onChange={(e) => handleFilterChange('genderPreference', e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Any Gender</option>
                <option value="both">Both Genders</option>
                <option value="male">Male Only</option>
                <option value="female">Female Only</option>
              </select>

              {/* NEW: Vegetarian Preference Filter */}
              <select
                value={filters.vegetarianPreference}
                onChange={(e) => handleFilterChange('vegetarianPreference', e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Any Diet</option>
                <option value="both">Vegetarian & Non-Veg</option>
                <option value="vegetarian">Vegetarian Only</option>
                <option value="non-vegetarian-exceptions">Non-Veg with Exceptions</option>
              </select>
            </div>

            {/* Amenities Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Amenities</label>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                {amenityOptions.map(amenity => (
                  <label key={amenity} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={filters.amenities.includes(amenity)}
                      onChange={() => handleAmenityToggle(amenity)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700 capitalize">
                      {amenity.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end space-x-4">
          <button
            onClick={clearFilters}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Clear All Filters
          </button>
          <button
            onClick={handleApplyFilters}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Apply Filters
          </button>
        </div>
      </div>

      {/* Results Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold text-gray-900">
            {properties.length} {properties.length === 1 ? 'Property' : 'Properties'} Found
          </h2>
        </div>

        {properties.length === 0 ? (
          <div className="text-center py-12">
            <Search className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">
              {loading ? 'Loading properties...' : 'No properties found matching your criteria'}
            </p>
            <p className="text-gray-400">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {properties.map((property) => (
              <PropertyCard
                key={property._id}
                property={property}
                onViewDetails={handleViewDetails}
                onShowInterest={handleShowInterest}
                showOwnerInfo={true}
                showStatusDropdown={false}
              />
            ))}
          </div>
        )}
      </div>

      {/* Property Modal */}
      {showModal && selectedProperty && (
        <PropertyModal
          property={selectedProperty}
          onClose={() => {
            setShowModal(false);
            setSelectedProperty(null);
          }}
          onShowInterest={handleShowInterest}
        />
      )}
    </div>
  );
};

export default BrowseProperties;