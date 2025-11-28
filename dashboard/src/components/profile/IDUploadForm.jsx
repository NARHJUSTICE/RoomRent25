import { useState } from 'react';
import { useAuth } from '../../context/useAuth';
// Cookies no longer needed — uploads use authAxios from context

const IDUploadForm = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { user, updateUser, authAxios } = useAuth();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Check file type (PDF, JPEG, PNG)
      const validTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
      if (!validTypes.includes(selectedFile.type)) {
        setError('Please select a PDF, JPEG, or PNG file');
        setFile(null);
        return;
      }

      // Check file size (max 5MB)
      if (selectedFile.size > 5 * 1024 * 1024) {
        setError('File size must be less than 5MB');
        setFile(null);
        return;
      }

      setError('');
      setFile(selectedFile);
      setMessage('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file first');
      return;
    }

    setUploading(true);
    setError('');
    setMessage('');

    const formData = new FormData();
    formData.append('document', file);

    try {
      // Use authenticated axios instance from context (authAxios)
      // authAxios already sets the Authorization header; let axios set multipart headers automatically
      const response = await authAxios.post('/upload/id-proof', formData);

      setMessage('ID proof uploaded successfully!');
      
      // Update user context with the new document URL
      if (response.data.documentUrl) {
        updateUser({ ...user, idProofDocument: response.data.documentUrl });
      }
      
      // Reset file input
      setFile(null);
      e.target.reset();

    } catch (error) {
      console.error('Upload error:', error);
      setError(error.response?.data?.message || 'Error uploading document. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h3 className="text-lg font-semibold mb-4">Upload ID Proof</h3>
      
      {user?.idProofDocument ? (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded">
          <p className="text-green-700">✅ ID Proof already uploaded</p>
            <div className="flex items-center space-x-3">
              <button
                onClick={async () => {
                  try {
                    // Preview blob in a new tab (no server-side recording)
                    const response = await authAxios.get('/auth/me/id-proof/download', { responseType: 'blob' });
                    const blob = new Blob([response.data], { type: response.headers?.['content-type'] || undefined });
                    const url = window.URL.createObjectURL(blob);
                    window.open(url, '_blank', 'noopener');
                  } catch (err) {
                    console.error('Failed to open ID proof', err);
                    setError('Failed to open ID proof.');
                  }
                }}
                className="text-blue-600 hover:underline text-sm"
              >
                View current ID document
              </button>

              <button
                onClick={async () => {
                  // Explicit download action (download for tenant) — does not record in application logs
                  try {
                    setUploading(true);
                    const resp = await authAxios.get('/auth/me/id-proof/download', { responseType: 'blob' });
                    const disposition = resp.headers?.['content-disposition'] || '';
                    const match = disposition.match(/filename=\"?([^\";]+)\"?/);
                    let filename = match && match[1] ? match[1] : (user?.idProofDocument ? user.idProofDocument.split('/').pop() : 'id-proof');
                    const blob = new Blob([resp.data], { type: resp.headers?.['content-type'] || undefined });
                    const blobUrl = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = filename;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    window.URL.revokeObjectURL(blobUrl);
                  } catch (err) {
                    console.error('Download failed', err);
                    setError('Failed to download ID proof');
                  } finally {
                    setUploading(false);
                  }
                }}
                className="text-sm px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Download
              </button>
            </div>
        </div>
      ) : (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-yellow-700">⚠️ ID Proof required to express interest in properties</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select ID Document (PDF, JPEG, or PNG)
          </label>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={handleFileChange}
            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            disabled={uploading}
          />
          <p className="text-xs text-gray-500 mt-1">Max file size: 5MB</p>
        </div>

        {file && (
          <div className="p-3 bg-gray-50 rounded">
            <p className="text-sm font-medium">Selected file: {file.name}</p>
            <p className="text-xs text-gray-500">Size: {(file.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        )}

        {message && (
          <div className="p-3 bg-green-50 border border-green-200 rounded">
            <p className="text-green-700 text-sm">{message}</p>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || !file}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <span className="flex items-center justify-center">
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Uploading...
            </span>
          ) : (
            'Upload ID Proof'
          )}
        </button>
      </form>
    </div>
  );
};

export default IDUploadForm;