import React, { useState, useEffect } from 'react';
import { 
  MapPin, 
  Calendar, 
  Check, 
  X, 
  Clock, 
  FileText, 
  DollarSign, 
  Home, 
  User, 
  Phone
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';

const TenantApplications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [withdrawingId, setWithdrawingId] = useState(null);
  const { token } = useAuth();

  const fetchMyApplications = async () => {
    try {
      setLoading(true);
      // FIXED: Using full URL to avoid path issues
      const response = await axios.get(`http://localhost:5001/api/applications/my-applications?status=${statusFilter}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // Add safety check - ensure response.data is always an array
      setApplications(Array.isArray(response.data) ? response.data : []);
      
    } catch (error) {
      toast.error('Failed to load your applications');
      console.error('Error fetching applications:', error);
      // Set applications to empty array on error
      setApplications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchMyApplications();
    }
  }, [token, statusFilter]);

  const handleWithdraw = async (applicationId) => {
    if (!window.confirm('Are you sure you want to withdraw this application? This action cannot be undone.')) {
      return;
    }

    setWithdrawingId(applicationId);
    try {
      await axios.patch(
        `http://localhost:5001/api/applications/${applicationId}/withdraw`, // FIXED: Added full URL
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success('Application withdrawn successfully');
      setApplications(applications.filter(app => app._id !== applicationId));
    } catch (error) {
      toast.error('Failed to withdraw application');
      console.error('Error withdrawing application:', error);
    } finally {
      setWithdrawingId(null);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'approved': return 'bg-green-100 text-green-800 border-green-200';
      case 'rejected': return 'bg-red-100 text-red-800 border-red-200';
      case 'withdrawn': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return <Clock className="w-4 h-4" />;
      case 'approved': return <Check className="w-4 h-4" />;
      case 'rejected': return <X className="w-4 h-4" />;
      case 'withdrawn': return <FileText className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  const getStatusDescription = (status) => {
    switch (status) {
      case 'pending': return 'Your application is under review by the landlord';
      case 'approved': return 'Congratulations! Your application has been approved';
      case 'rejected': return 'Your application was not approved for this property';
      case 'withdrawn': return 'You have withdrawn this application';
      default: return 'Status unknown';
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">My Applications</h2>
        <div className="flex justify-center items-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  // Safe applications array
  const safeApplications = Array.isArray(applications) ? applications : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Applications</h1>
          <p className="text-gray-600 mt-1">Track your rental applications</p>
        </div>
        
        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">All Applications</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
      </div>

      {/* Applications Grid */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900">
            {safeApplications.length} Application{safeApplications.length !== 1 ? 's' : ''} Found
          </h2>
        </div>

        {safeApplications.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">No applications found</p>
            <p className="text-gray-400">Your rental applications will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {safeApplications.map((application) => (
              <div key={application._id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex justify-between items-start">
                  {/* Property Info */}
                  <div className="flex-1">
                    <div className="flex items-start space-x-4">
                      {/* Property Image */}
                      <div className="flex-shrink-0">
                        {application.property && application.property.photos && application.property.photos.length > 0 ? (
                          <img
                            src={`http://localhost:5001/uploads/properties/${application.property.photos[0]}`}
                            alt={application.property.title || 'Property'}
                            className="w-20 h-20 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="w-20 h-20 bg-gray-200 rounded-lg flex items-center justify-center">
                            <Home className="w-8 h-8 text-gray-400" />
                          </div>
                        )}
                      </div>

                      {/* Property Details */}
                      <div className="flex-1">
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">
                          {application.property?.title || 'Unknown Property'}
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                          <div className="flex items-center text-gray-600">
                            <MapPin className="w-4 h-4 mr-2" />
                            {application.property?.address?.street || 'Unknown street'}, {application.property?.address?.city || 'Unknown city'}
                          </div>
                          <div className="flex items-center text-green-600 font-semibold">
                            <DollarSign className="w-4 h-4 mr-1" />
                            {application.property?.rentPrice || 'N/A'}/month
                          </div>
                        </div>

                        {/* Landlord Info */}
                        {application.property?.owner && (
                          <div className="flex items-center text-sm text-gray-600 mb-3">
                            <User className="w-4 h-4 mr-2" />
                            <span className="font-medium">Landlord:</span>
                            <span className="ml-1">{application.property.owner.name || 'Unknown'}</span>
                            {application.property.owner.phone && (
                              <>
                                <span className="mx-2">•</span>
                                <span>{application.property.owner.phone}</span>
                              </>
                            )}
                          </div>
                        )}

                        {/* Application Message */}
                        {application.message && (
                          <div className="mb-3">
                            <p className="text-sm text-gray-700 bg-blue-50 p-3 rounded-lg">
                              <strong>Your Message:</strong> {application.message}
                            </p>
                          </div>
                        )}

                        {/* Status Description */}
                        <div className="text-sm text-gray-600">
                          {getStatusDescription(application.status)}
                        </div>

                        {/* Review Notes */}
                        {application.reviewNotes && (
                          <div className="mt-2 p-3 bg-gray-50 rounded-lg border">
                            <p className="text-sm font-medium text-gray-700 mb-1">Landlord Feedback:</p>
                            <p className="text-sm text-gray-600">{application.reviewNotes}</p>
                          </div>
                        )}

                        {/* Application Date */}
                        <div className="flex items-center mt-3 text-sm text-gray-500">
                          <Calendar className="w-4 h-4 mr-1" />
                          Applied on {application.appliedAt ? new Date(application.appliedAt).toLocaleDateString() : 'Unknown date'}
                          {application.reviewedAt && (
                            <>
                              <span className="mx-2">•</span>
                              Reviewed on {new Date(application.reviewedAt).toLocaleDateString()}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status and Actions */}
                  <div className="flex flex-col items-end space-y-3 ml-4">
                    {/* Status Badge */}
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(application.status)}`}>
                      {getStatusIcon(application.status)}
                      <span className="ml-1 capitalize">{application.status || 'unknown'}</span>
                    </span>

                    {/* Withdraw Button */}
                    {application.status === 'pending' && (
                      <button
                        onClick={() => handleWithdraw(application._id)}
                        disabled={withdrawingId === application._id}
                        className="flex items-center px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 text-sm"
                      >
                        {withdrawingId === application._id ? (
                          <>
                            <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1"></div>
                            Withdrawing...
                          </>
                        ) : (
                          <>
                            <X className="w-4 h-4 mr-1" />
                            Withdraw
                          </>
                        )}
                      </button>
                    )}

                    {/* Contact Landlord for Approved Applications */}
                    {application.status === 'approved' && application.property?.owner?.phone && (
                      <a
                        href={`tel:${application.property.owner.phone}`}
                        className="flex items-center px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                      >
                        <Phone className="w-4 h-4 mr-1" />
                        Contact Landlord
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TenantApplications;