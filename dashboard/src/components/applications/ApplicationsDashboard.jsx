import React, { useState, useEffect } from 'react';
import { Mail, Phone, MapPin, Calendar, Check, X, Clock, FileText, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';

const ApplicationsDashboard = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showIdPreview, setShowIdPreview] = useState(false);
  const [idPreviewUrl, setIdPreviewUrl] = useState(null);
  const [idPreviewType, setIdPreviewType] = useState(null); // 'image' | 'pdf' | null
  const [idPreviewAppId, setIdPreviewAppId] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [idPreviewLoading, setIdPreviewLoading] = useState(false);
  const [idPreviewDownloadLogs, setIdPreviewDownloadLogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const { authAxios, token, user } = useAuth();

  // DEBUG LOGS
  console.log('🔍 [FRONTEND DEBUG] ApplicationsDashboard mounted');
  console.log('🔍 [FRONTEND DEBUG] User:', user);
  console.log('🔍 [FRONTEND DEBUG] Token exists:', !!token);
  console.log('🔍 [FRONTEND DEBUG] User role:', user?.role);
  console.log('🔍 [FRONTEND DEBUG] Loading state:', loading);

  const fetchApplications = async () => {
    try {
      console.log('🔄 [FRONTEND DEBUG] Starting fetchApplications');
      console.log('🔄 [FRONTEND DEBUG] API URL:', `/applications/landlord/applications?status=${statusFilter}`);
      
      setLoading(true);
      const response = await authAxios.get(`/applications/landlord/applications?status=${statusFilter}`);
      
      console.log('✅ [FRONTEND DEBUG] API Response received:', response.data);
      console.log('✅ [FRONTEND DEBUG] Response data structure:', Object.keys(response.data));
      
      // FIX: Handle both response structures for safety
      const applicationsData = response.data.applications || response.data;
      console.log('✅ [FRONTEND DEBUG] Applications data extracted:', applicationsData);
      console.log('✅ [FRONTEND DEBUG] Applications count:', applicationsData?.length || 0);
      
      // Add safe data handling
      setApplications(Array.isArray(applicationsData) ? applicationsData : []);
    } catch (error) {
      console.error('❌ [FRONTEND DEBUG] API Error:', error);
      console.error('❌ [FRONTEND DEBUG] Error response:', error.response?.data);
      console.error('❌ [FRONTEND DEBUG] Error status:', error.response?.status);
      toast.error('Failed to load applications');
      setApplications([]); // Ensure applications is always an array
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    console.log('🔄 [FRONTEND DEBUG] useEffect triggered');
    console.log('🔄 [FRONTEND DEBUG] Token:', token);
    console.log('🔄 [FRONTEND DEBUG] User role:', user?.role);
    
    if (token && user?.role === 'landlord') {
      console.log('🔄 [FRONTEND DEBUG] Conditions met, fetching applications...');
      fetchApplications();
    } else {
      console.log('❌ [FRONTEND DEBUG] Conditions NOT met:');
      console.log('❌ [FRONTEND DEBUG] - Token exists:', !!token);
      console.log('❌ [FRONTEND DEBUG] - User is landlord:', user?.role === 'landlord');
      console.log('❌ [FRONTEND DEBUG] - Actual user role:', user?.role);
      setLoading(false);
    }
  }, [token, statusFilter, user?.role]);

  const handleStatusUpdate = async (applicationId, newStatus, reviewNotes = '') => {
    setUpdatingStatus(applicationId);
    try {
      const response = await authAxios.patch(
        `/applications/${applicationId}/status`,
        { status: newStatus, reviewNotes }
      );

      toast.success(`Application ${newStatus} successfully`);
      setApplications(applications.map(app => 
        app._id === applicationId ? response.data.application : app
      ));
      setShowModal(false);
    } catch (error) {
      toast.error('Failed to update application status');
      console.error('Error updating application:', error);
    } finally {
      setUpdatingStatus(null);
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

  // Safe data access helper functions
  const getApplicantName = (application) => {
    return application?.applicant?.name || 'Unknown Applicant';
  };

  const getApplicantRole = (application) => {
    return application?.applicant?.role || 'Not specified';
  };

  const getApplicantEmail = (application) => {
    return application?.applicant?.email || 'No email provided';
  };

  const getApplicantPhone = (application) => {
    return application?.applicant?.phone || 'No phone provided';
  };

  const getApplicantProfileImage = (application) => {
    return application?.applicant?.profileImage || null;
  };

  const getIdProofDocument = (application) => {
    return application?.applicant?.idProofDocument || null;
  };

  // Build full URL for ID/document paths returned from server
  const buildDocumentUrl = (rawPath) => {
    if (!rawPath) return null;
    return rawPath.startsWith('/') ? `http://localhost:5001${rawPath}` : `http://localhost:5001/uploads/documents/${rawPath}`;
  };

  const getPropertyTitle = (application) => {
    return application?.property?.title || 'Unknown Property';
  };

  const getPropertyAddress = (application) => {
    const address = application?.property?.address;
    if (!address) return 'Address not available';
    return `${address.street || ''}, ${address.city || ''}`.trim().replace(/^,\s*/, '');
  };

  const getPropertyRentPrice = (application) => {
    return application?.property?.rentPrice || 'N/A';
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Tenant Applications</h2>
        <div className="flex justify-center items-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Tenant Applications</h1>
          <p className="text-gray-600 mt-1">Manage rental applications for your properties</p>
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
        </select>
      </div>

      {/* Applications Grid */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900">
            {applications.length} Application{applications.length !== 1 ? 's' : ''} Found
          </h2>
        </div>

        {applications.length === 0 ? (
          <div className="text-center py-12">
            <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">No applications found</p>
            <p className="text-gray-400">Applications from tenants will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {applications.map((application) => (
              <div key={application._id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex justify-between items-start">
                  {/* Applicant Info */}
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-3">
                      {getApplicantProfileImage(application) ? (
                        <img
                          src={`http://localhost:5001/uploads/profiles/${getApplicantProfileImage(application)}`}
                          alt={getApplicantName(application)}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center">
                          <User className="w-6 h-6 text-gray-400" />
                        </div>
                      )}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {getApplicantName(application)}
                        </h3>
                        <p className="text-gray-600 capitalize">{getApplicantRole(application)}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <Mail className="w-4 h-4 mr-2" />
                        {getApplicantEmail(application)}
                      </div>
                      <div className="flex items-center">
                        <Phone className="w-4 h-4 mr-2" />
                        {getApplicantPhone(application)}
                      </div>
                    </div>

                    {/* Property Info */}
                    <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                      <h4 className="font-medium text-gray-900 mb-2">{getPropertyTitle(application)}</h4>
                      <div className="flex items-center text-sm text-gray-600">
                        <MapPin className="w-4 h-4 mr-1" />
                        {getPropertyAddress(application)}
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        ${getPropertyRentPrice(application)}/month
                      </div>
                    </div>

                    {/* Application Message */}
                    {application.message && (
                      <div className="mt-3">
                        <p className="text-sm text-gray-700 bg-blue-50 p-3 rounded-lg">
                          <strong>Applicant Message:</strong> {application.message}
                        </p>
                      </div>
                    )}

                    {/* Application Date */}
                    <div className="flex items-center mt-3 text-sm text-gray-500">
                      <Calendar className="w-4 h-4 mr-1" />
                      Applied on {application.appliedAt ? new Date(application.appliedAt).toLocaleDateString() : 'Unknown date'}
                    </div>
                  </div>

                  {/* Status and Actions */}
                  <div className="flex flex-col items-end space-y-3 ml-4">
                    {/* Status Badge */}
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(application.status)}`}>
                      {getStatusIcon(application.status)}
                      <span className="ml-1 capitalize">{application.status || 'unknown'}</span>
                    </span>

                    {/* Action Buttons */}
                    {application.status === 'pending' && (
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleStatusUpdate(application._id, 'approved')}
                          disabled={updatingStatus === application._id}
                          className="flex items-center px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 text-sm"
                        >
                          {updatingStatus === application._id ? (
                            <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1"></div>
                          ) : (
                            <Check className="w-4 h-4 mr-1" />
                          )}
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setSelectedApplication(application);
                            setShowModal(true);
                          }}
                          disabled={updatingStatus === application._id}
                          className="flex items-center px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 text-sm"
                        >
                          <X className="w-4 h-4 mr-1" />
                          Reject
                        </button>
                      </div>
                    )}

                    {/* View ID Proof */}
                                    {getIdProofDocument(application) && (
                                      <>
                                        <div
                                          role="button"
                                          tabIndex={0}
                                          onClick={async () => {
                                            // Fetch protected document as blob and preview via object URL
                                            setIdPreviewLoading(true);
                                            try {
                                              const response = await authAxios.get(`/applications/${application._id}/id-proof/download`, { responseType: 'blob' });
                                              const contentType = response.headers?.['content-type'] || '';

                                              let type = 'image';
                                              if (contentType.includes('pdf') || (application.applicant?.idProofDocument || '').toLowerCase().endsWith('.pdf')) type = 'pdf';

                                              const blob = new Blob([response.data], { type: contentType || undefined });
                                              const blobUrl = window.URL.createObjectURL(blob);

                                              setIdPreviewUrl(blobUrl);
                                              setIdPreviewType(type);
                                              setIdPreviewAppId(application._id);
                                              setIdPreviewDownloadLogs(application.downloadLogs || []);
                                              setShowIdPreview(true);
                                            } catch (err) {
                                              console.error('Preview fetch failed', err);
                                              toast.error('Failed to load document preview');
                                            } finally {
                                              setIdPreviewLoading(false);
                                            }
                                          }}
                                          className="flex items-center px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm cursor-pointer"
                                        >
                                          {idPreviewLoading ? (
                                            <div className="flex items-center space-x-2">
                                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                                              <span>Loading...</span>
                                            </div>
                                          ) : (
                                            <>
                                              <FileText className="w-4 h-4 mr-1" />
                                              <span>View ID Proof</span>
                                            </>
                                          )}

                                          {/* Inline small open-in-new-tab control inside the same clickable control */}
                                          <button
                                            onClick={async (e) => {
                                              e.stopPropagation();
                                              try {
                                                const response = await authAxios.get(`/applications/${application._id}/id-proof/download`, { responseType: 'blob' });
                                                const blob = new Blob([response.data], { type: response.headers?.['content-type'] || undefined });
                                                const blobUrl = window.URL.createObjectURL(blob);
                                                window.open(blobUrl, '_blank', 'noopener');
                                              } catch (err) {
                                                console.error('Open in new tab failed', err);
                                                toast.error('Failed to open document');
                                              }
                                            }}
                                            title="Open in new tab"
                                            className="ml-3 inline-flex items-center justify-center w-7 h-7 text-xs bg-white rounded border border-white text-gray-700 hover:bg-gray-50"
                                          >
                                            ⇱
                                          </button>
                                        </div>

                                        {application.downloadsCount > 0 && (
                                          <div className="text-xs text-gray-100 mt-1 px-2 py-0.5 bg-blue-700 rounded-full ml-2">{application.downloadsCount} download{application.downloadsCount !== 1 ? 's' : ''}</div>
                                        )}
                                      </>
                                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rejection Modal */}
      {showModal && selectedApplication && (
        <RejectionModal
          application={selectedApplication}
          onClose={() => {
            setShowModal(false);
            setSelectedApplication(null);
          }}
          onReject={(reviewNotes) => handleStatusUpdate(selectedApplication._id, 'rejected', reviewNotes)}
          loading={updatingStatus === selectedApplication._id}
          getApplicantName={getApplicantName}
          getPropertyTitle={getPropertyTitle}
        />
      )}

      {/* ID Preview Modal */}
      {showIdPreview && idPreviewUrl && (
        <IdPreviewModal
          url={idPreviewUrl}
          type={idPreviewType}
          applicationId={idPreviewAppId}
          onClose={() => {
            // revoke blob URL if it exists
            try {
              if (idPreviewUrl && idPreviewUrl.startsWith('blob:')) {
                window.URL.revokeObjectURL(idPreviewUrl);
              }
            } catch (er) {
              /* ignore */
            }

            setShowIdPreview(false);
            setIdPreviewAppId(null);
            setIdPreviewUrl(null);
            setIdPreviewType(null);
          }}
          onDownload={async (applicationId) => {
            setDownloading(true);
            try {
              const response = await authAxios.get(`/applications/${applicationId}/id-proof/download?record=true`, {
                responseType: 'blob'
              });

              const disposition = response.headers?.['content-disposition'] || '';
              const match = disposition.match(/filename=\"?([^\";]+)\"?/);
              let filename = (match && match[1]) ? match[1] : null;
              if (!filename) {
                const parts = idPreviewUrl.split('/');
                filename = parts[parts.length - 1] || 'document';
              }

              const blob = new Blob([response.data]);
              const blobURL = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = blobURL;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              a.remove();
              window.URL.revokeObjectURL(blobURL);

              toast.success('Download started');
              // Optimistically update downloads count for the application so UI reflects the new value
              setApplications(prev => prev.map(app => {
                if (app._id === applicationId) {
                  const newLog = { by: { _id: user._id, name: user.name, email: user.email }, at: new Date() };
                  setIdPreviewDownloadLogs(prevLogs => [...prevLogs, newLog]);
                  return { ...app, downloadsCount: (app.downloadsCount || 0) + 1, downloadLogs: [...(app.downloadLogs || []), newLog] };
                }
                return app;
              }));
              // Optimistically update downloads count for the application so UI reflects the new value
              setApplications(prev => prev.map(app => {
                if (app._id === applicationId) {
                  return { ...app, downloadsCount: (app.downloadsCount || 0) + 1 };
                }
                return app;
              }));
            } catch (err) {
              console.error('Download failed', err);
              toast.error('Failed to download document');
            } finally {
              setDownloading(false);
            }
          }}
          downloading={downloading}
          downloadLogs={idPreviewDownloadLogs}
        />
      )}
    </div>
  );
};

// Updated Rejection Modal Component with safe data access
const RejectionModal = ({ application, onClose, onReject, loading, getApplicantName, getPropertyTitle }) => {
  const [reviewNotes, setReviewNotes] = useState('');

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-md w-full p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Reject Application</h3>
        
        <p className="text-gray-600 mb-4">
          Are you sure you want to reject {getApplicantName(application)}'s application for {getPropertyTitle(application)}?
        </p>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Rejection Notes (Optional)
          </label>
          <textarea
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Provide feedback for the applicant..."
          />
        </div>

        <div className="flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onReject(reviewNotes)}
            disabled={loading}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2"></div>
                Rejecting...
              </>
            ) : (
              'Reject Application'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ID Preview Modal component
const IdPreviewModal = ({ url, type, onClose, applicationId, onDownload, downloading, downloadLogs = [] }) => {
  if (!url) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-4xl w-full p-4 md:p-6 shadow-lg">
        <div className="flex justify-between items-start mb-3">
          <h4 className="text-lg font-semibold">ID Proof Preview</h4>
          <div className="flex items-center space-x-2">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm inline-flex items-center px-3 py-1 border border-gray-200 rounded text-gray-700 hover:bg-gray-50"
            >
              Open in new tab
            </a>

            <button
              onClick={() => { if (onDownload && applicationId) onDownload(applicationId); }}
              disabled={downloading}
              className={`text-sm inline-flex items-center px-3 py-1 border rounded ${downloading ? 'bg-gray-200 text-gray-600 cursor-wait' : 'bg-green-600 text-white hover:bg-green-700'}`}
            >
              {downloading ? (
                <span className="flex items-center space-x-2"><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg><span>Downloading...</span></span>
              ) : (
                'Download'
              )}
            </button>

            <button
              onClick={onClose}
              className="text-sm px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Close
            </button>
          </div>
        </div>

        <div className="w-full h-[70vh] flex items-center justify-center bg-gray-50 rounded">
          {type === 'image' ? (
            <img src={url} alt="ID Preview" className="max-h-[65vh] object-contain" />
          ) : type === 'pdf' ? (
            <object data={url} type="application/pdf" width="100%" height="100%">
              <iframe src={url} title="ID PDF" className="w-full h-full" />
            </object>
          ) : (
            <div className="p-4 text-center text-gray-700">Document preview not available for this file type.</div>
          )}
        </div>

        {/* Audit history */}
        <div className="mt-4 border-t pt-3 text-sm text-gray-700">
          <h5 className="text-sm font-medium text-gray-900 mb-2">Audit history</h5>
          {downloadLogs.length === 0 ? (
            <p className="text-xs text-gray-500">No downloads yet</p>
          ) : (
            <div className="space-y-2 max-h-36 overflow-auto">
              {downloadLogs.map((log, idx) => (
                <div key={idx} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                  <div>
                    <div className="font-medium text-gray-900">{log.by?.name || 'Unknown'}</div>
                    <div className="text-xs text-gray-500">{log.by?.email || ''}</div>
                  </div>
                  <div className="text-xs text-gray-500">{new Date(log.at).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ApplicationsDashboard;