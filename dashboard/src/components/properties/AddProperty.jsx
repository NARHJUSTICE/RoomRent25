import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { MapPin, Upload, DollarSign, Home, Bed, Bath, Users, Utensils } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';

const AddProperty = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [vegetarianPreference, setVegetarianPreference] = useState('both'); // Default to both
  const { user, token, authAxios } = useAuth();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors },
    watch
  } = useForm();
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Re-usable geocoding helper used by both the "Find coordinates" button and onSubmit fallback
  const performGeocode = async (overrides = {}) => {
    setIsGeocoding(true);
    try {
      const values = getValues();
      const data = { ...values, ...overrides };
      const addressParts = [data.houseNumber, data.street, data.city, data.region, data.postalCode, data.country]
        .filter(Boolean)
        .join(', ');

      if (!addressParts) {
        toast.error('Please provide a full address to geocode');
        setIsGeocoding(false);
        return null;
      }

      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addressParts)}&limit=1`;
      const resp = await fetch(nominatimUrl, { headers: { 'User-Agent': 'RoomRent25/1.0 (dev contact@example.com)' } });
      const results = await resp.json();
      if (Array.isArray(results) && results.length > 0) {
        const foundLat = parseFloat(results[0].lat);
        const foundLon = parseFloat(results[0].lon);
        if (Number.isFinite(foundLat) && Number.isFinite(foundLon)) {
          setValue('latitude', String(foundLat));
          setValue('longitude', String(foundLon));
          toast.success('Coordinates found and filled from address');
          setIsGeocoding(false);
          return { lat: foundLat, lon: foundLon };
        }
      }

      toast.error('Geocoding failed: no results');
      setIsGeocoding(false);
      return null;
    } catch (err) {
      console.error('Geocoding error (client):', err);
      toast.error('Geocoding failed (network)');
      setIsGeocoding(false);
      return null;
    }
  };

  // Watch vegetarian preference to conditionally show exceptions field
  const watchVegetarianPreference = watch('vegetarianPreference', 'both');
  // Watch coordinates so map preview updates
  const watchedLat = watch('latitude');
  const watchedLon = watch('longitude');
  // Watch total rooms to set available rooms default
  const watchTotalRooms = watch('totalRooms', 1);

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files);
    setSelectedFiles(files);
    toast.success(`${files.length} file(s) selected`);
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);

    try {
      console.log('User role:', user?.role);
      console.log('Token exists:', !!token);
      console.log('Making API request to:', 'http://localhost:5001/api/properties');

      if (!token) {
        toast.error('Authentication required. Please log in again.');
        return;
      }

      if (user?.role !== 'landlord') {
        toast.error('Only landlords can add properties. Your role: ' + user?.role);
        return;
      }

      // Create the property data with new fields
      // Client-side validation and coercion
      let lon = data.longitude ? parseFloat(data.longitude) : NaN;
      let lat = data.latitude ? parseFloat(data.latitude) : NaN;

      // If coordinates are missing or invalid, try to geocode address (OpenStreetMap Nominatim)
      const needsGeocode = !Number.isFinite(lon) || !Number.isFinite(lat);
      if (needsGeocode) {
        // Build a readable address from form fields
        const addressParts = [data.houseNumber, data.street, data.city, data.region, data.postalCode, data.country]
          .filter(Boolean)
          .join(', ');

        if (!addressParts) {
          toast.error('Please provide coordinates or a valid address to geocode.');
          setIsSubmitting(false);
          return;
        }

        const geocodeResult = await performGeocode(data);
        if (!geocodeResult) {
          setIsSubmitting(false);
          return;
        }
        lat = geocodeResult.lat;
        lon = geocodeResult.lon;
      }

      if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
        toast.error('Invalid coordinates. Latitude must be between -90 and 90; longitude between -180 and 180.');
        setIsSubmitting(false);
        return;
      }

      const propertyData = {
        title: data.title,
        description: data.description,
        houseNumber: data.houseNumber,
        address: {
          street: data.street,
          city: data.city,
          region: data.region,
          postalCode: data.postalCode,
          country: data.country
        },
        location: {
          type: 'Point',
          coordinates: [lon, lat]
        },
        amenities: data.amenities ? data.amenities.split(',').map(a => a.trim()) : [],
        genderPreference: data.genderPreference,
        vegetarianPreference: data.vegetarianPreference,
        vegetarianExceptions: data.vegetarianExceptions || '',
        totalRooms: parseInt(data.totalRooms, 10) || 1,
        availableRooms: parseInt(data.totalRooms, 10) || 1,
        occupiedRooms: 0,
        rentPrice: Number(data.rentPrice) || 0,
        propertyType: data.propertyType,
        bedrooms: Number(data.bedrooms) || 0,
        bathrooms: Number(data.bathrooms) || 0
      };

      console.log('Property data:', propertyData);

      const propertyResponse = await authAxios.post('/properties', propertyData);
      
      console.log('Property created successfully:', propertyResponse.data);

      const newProperty = propertyResponse.data.property;
      const propertyId = newProperty._id;

      // Upload media with the property ID
      if (selectedFiles.length > 0) {
        const uploadFormData = new FormData();
        selectedFiles.forEach(file => {
          uploadFormData.append('media', file);
        });

        console.log('Uploading files for property:', propertyId);

        await authAxios.post(
          `/upload/property-media/${propertyId}`,
          uploadFormData,
          {
            headers: { 
              'Content-Type': 'multipart/form-data'
            }
          }
        );
      }

      toast.success('Property created successfully with media!');
      reset();
      setSelectedFiles([]);
      setVegetarianPreference('both'); // Reset to default
      
    } catch (error) {
      console.error('Error creating property:', error);
      console.error('Error response:', error.response);
      const message = error.response?.data?.message || 'Failed to add property';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg shadow p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Add New Property</h1>
          <p className="text-gray-600 mt-2">List your property for rent</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Property Title *
              </label>
              <input
                {...register('title', { required: 'Title is required' })}
                type="text"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Beautiful 2-bedroom apartment"
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Property Type *
              </label>
              <select
                {...register('propertyType', { required: 'Property type is required' })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select property type</option>
                <option value="apartment">Apartment</option>
                <option value="house">House</option>
                <option value="room">Room</option>
                <option value="studio">Studio</option>
              </select>
              {errors.propertyType && (
                <p className="mt-1 text-sm text-red-600">{errors.propertyType.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description *
            </label>
            <textarea
              {...register('description', { required: 'Description is required' })}
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Describe your property..."
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
            )}
          </div>

          {/* Property Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bedrooms *
              </label>
              <div className="relative">
                <Bed className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  {...register('bedrooms', { 
                    required: 'Number of bedrooms is required',
                    min: { value: 1, message: 'Must be at least 1' }
                  })}
                  type="number"
                  min="1"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              {errors.bedrooms && (
                <p className="mt-1 text-sm text-red-600">{errors.bedrooms.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bathrooms *
              </label>
              <div className="relative">
                <Bath className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  {...register('bathrooms', { 
                    required: 'Number of bathrooms is required',
                    min: { value: 1, message: 'Must be at least 1' }
                  })}
                  type="number"
                  min="1"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              {errors.bathrooms && (
                <p className="mt-1 text-sm text-red-600">{errors.bathrooms.message}</p>
              )}
            </div>

            {/* NEW: Total Rooms Configuration */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Total Rooms *
              </label>
              <div className="relative">
                <Home className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  {...register('totalRooms', { 
                    required: 'Number of rooms is required',
                    min: { value: 1, message: 'Must be at least 1' }
                  })}
                  type="number"
                  min="1"
                  defaultValue="1"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              {errors.totalRooms && (
                <p className="mt-1 text-sm text-red-600">{errors.totalRooms.message}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                {watchTotalRooms > 1 ? `${watchTotalRooms} rooms available for rent` : 'Single room property'}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Rent Price ($/month) *
              </label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  {...register('rentPrice', { 
                    required: 'Rent price is required',
                    min: { value: 1, message: 'Must be greater than 0' }
                  })}
                  type="number"
                  min="1"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              {errors.rentPrice && (
                <p className="mt-1 text-sm text-red-600">{errors.rentPrice.message}</p>
              )}
            </div>
          </div>

          {/* NEW: Multi-Room Information Card */}
          {watchTotalRooms > 1 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <Home className="w-5 h-5 text-blue-600 mr-2" />
                <h3 className="text-lg font-semibold text-blue-800">Multi-Room Property Setup</h3>
              </div>
              <div className="space-y-2 text-sm text-blue-700">
                <p>✅ <strong>{watchTotalRooms} rooms</strong> will be available for rent</p>
                <p>✅ Tenants can apply for individual rooms</p>
                <p>✅ Rooms are rented sequentially - one application at a time</p>
                <p>✅ Rejected applicants can apply again if rooms remain available</p>
                <p>✅ Property status updates automatically as rooms are rented</p>
              </div>
            </div>
          )}

          {/* NEW: Gender Preference */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Users className="inline w-4 h-4 mr-1" />
              Gender Preference *
            </label>
            <select
              {...register('genderPreference', { required: 'Gender preference is required' })}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="both">Both Genders Welcome</option>
              <option value="male">Male Only</option>
              <option value="female">Female Only</option>
            </select>
            {errors.genderPreference && (
              <p className="mt-1 text-sm text-red-600">{errors.genderPreference.message}</p>
            )}
          </div>

          {/* NEW: Vegetarian Preference */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Utensils className="inline w-4 h-4 mr-1" />
                Vegetarian Preference *
              </label>
              <select
                {...register('vegetarianPreference', { required: 'Vegetarian preference is required' })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                onChange={(e) => setVegetarianPreference(e.target.value)}
              >
                <option value="both">Vegetarian & Non-Vegetarian Allowed</option>
                <option value="vegetarian">Vegetarian Only</option>
                <option value="non-vegetarian-exceptions">Non-Vegetarian with Exceptions</option>
              </select>
              {errors.vegetarianPreference && (
                <p className="mt-1 text-sm text-red-600">{errors.vegetarianPreference.message}</p>
              )}
            </div>

            {/* Conditionally show exceptions field */}
            {watchVegetarianPreference === 'non-vegetarian-exceptions' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Non-Vegetarian Exceptions *
                </label>
                <textarea
                  {...register('vegetarianExceptions', { 
                    required: watchVegetarianPreference === 'non-vegetarian-exceptions' ? 'Please specify exceptions for non-vegetarian tenants' : false
                  })}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Specify exceptions for non-vegetarian tenants (e.g., no beef allowed, only chicken permitted, no cooking non-veg in kitchen, etc.)"
                />
                {errors.vegetarianExceptions && (
                  <p className="mt-1 text-sm text-red-600">{errors.vegetarianExceptions.message}</p>
                )}
                <p className="mt-1 text-sm text-gray-500">
                  Clearly state what non-vegetarian food items or cooking practices are allowed
                </p>
              </div>
            )}
          </div>

          {/* Address Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Address</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  House Number *
                </label>
                <input
                  {...register('houseNumber', { required: 'House number is required' })}
                  type="text"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="123A"
                />
                {errors.houseNumber && (
                  <p className="mt-1 text-sm text-red-600">{errors.houseNumber.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Street Address *
                </label>
                <input
                  {...register('street', { required: 'Street address is required' })}
                  type="text"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Main Street"
                />
                {errors.street && (
                  <p className="mt-1 text-sm text-red-600">{errors.street.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  City *
                </label>
                <input
                  {...register('city', { required: 'City is required' })}
                  type="text"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="New York"
                />
                {errors.city && (
                  <p className="mt-1 text-sm text-red-600">{errors.city.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Region/State *
                </label>
                <input
                  {...register('region', { required: 'Region is required' })}
                  type="text"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="NY"
                />
                {errors.region && (
                  <p className="mt-1 text-sm text-red-600">{errors.region.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Postal Code *
                </label>
                <input
                  {...register('postalCode', { required: 'Postal code is required' })}
                  type="text"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="10001"
                />
                {errors.postalCode && (
                  <p className="mt-1 text-sm text-red-600">{errors.postalCode.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Country *
                </label>
                <input
                  {...register('country', { required: 'Country is required' })}
                  type="text"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="USA"
                />
                {errors.country && (
                  <p className="mt-1 text-sm text-red-600">{errors.country.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* Location Coordinates */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <MapPin className="w-5 h-5 text-gray-600 mr-2" />
                <h3 className="text-lg font-semibold text-gray-900">Location Coordinates</h3>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => performGeocode()}
                  disabled={isGeocoding}
                  className="px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md hover:bg-blue-100 text-sm"
                >
                  {isGeocoding ? 'Finding...' : 'Find coordinates'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Latitude
                </label>
                <input
                  {...register('latitude', {
                    validate: value => {
                      if (value === undefined || value === '') return true; // allow empty - server will enforce if required
                      const n = Number(value);
                      if (!Number.isFinite(n)) return 'Latitude must be a valid number';
                      if (n < -90 || n > 90) return 'Latitude must be between -90 and 90';
                      return true;
                    }
                  })}
                  type="number"
                  step="any"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="40.7128"
                />
                {errors.latitude && (
                  <p className="mt-1 text-sm text-red-600">{errors.latitude.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Longitude
                </label>
                <input
                  {...register('longitude', {
                    validate: value => {
                      if (value === undefined || value === '') return true; // allow empty - server will enforce if required
                      const n = Number(value);
                      if (!Number.isFinite(n)) return 'Longitude must be a valid number';
                      if (n < -180 || n > 180) return 'Longitude must be between -180 and 180';
                      return true;
                    }
                  })}
                  type="number"
                  step="any"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="-74.0060"
                />
                {errors.longitude && (
                  <p className="mt-1 text-sm text-red-600">{errors.longitude.message}</p>
                )}
              </div>

              {/* Map preview shows when we have valid coordinates */}
              <div className="col-span-1 md:col-span-2">
                {(() => {
                  const lat = parseFloat(watchedLat);
                  const lon = parseFloat(watchedLon);
                  const validCoord = Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;

                  if (!validCoord) {
                    return (
                      <div className="mt-3 p-4 rounded-lg border border-dashed border-gray-200 text-sm text-gray-500">
                        Coordinates not set or invalid — use the <strong>Find coordinates</strong> button or enter latitude and longitude to preview location.
                      </div>
                    );
                  }

                  // Build OSM embed URL with a small bbox around the point
                  const boxSize = 0.01; // small area
                  const left = lon - boxSize;
                  const right = lon + boxSize;
                  const bottom = lat - boxSize;
                  const top = lat + boxSize;
                  const iframeSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lon}`;

                  return (
                    <div className="mt-3 rounded-lg overflow-hidden border">
                      <iframe
                        title="property-location"
                        src={iframeSrc}
                        style={{ width: '100%', height: '240px', border: 0 }}
                        loading="lazy"
                      />
                      <div className="p-2 text-xs text-gray-600 bg-gray-50 flex justify-between items-center">
                        <div>Preview from OpenStreetMap</div>
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Open larger map
                        </a>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            <p className="text-sm text-gray-500">
              Optional: You can get coordinates from Google Maps or other mapping services
            </p>
          </div>

          {/* Amenities */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Amenities
            </label>
            <input
              {...register('amenities')}
              type="text"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="WiFi, Parking, Gym, Pool (comma separated)"
            />
            <p className="mt-1 text-sm text-gray-500">
              Enter amenities separated by commas
            </p>
          </div>

          {/* File Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Photos & Videos
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors inline-block"
              >
                Select Files
              </label>
              <p className="text-gray-500 mt-2">
                Select photos and videos of your property
              </p>
            </div>

            {selectedFiles.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Selected Files ({selectedFiles.length})
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {selectedFiles.map((file, index) => (
                    <div key={index} className="text-sm text-gray-600 truncate">
                      {file.name}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="flex justify-end space-x-4">
            <button
              type="button"
              onClick={() => {
                reset();
                setSelectedFiles([]);
                setVegetarianPreference('both');
              }}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Clear Form
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            >
              <Home className="w-5 h-5 mr-2" />
              {isSubmitting ? 'Adding Property...' : 'Add Property'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddProperty;