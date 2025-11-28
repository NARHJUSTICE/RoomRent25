import React, { useState } from 'react';
import { BrowserRouter as Router, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import LoginForm from './components/auth/LoginForm';
import RegisterForm from './components/auth/RegisterForm';
import SubscriptionPrompt from './components/subscription/SubscriptionPrompt';
import Navigation from './components/layout/Navigation';
import ErrorBoundary from './components/ErrorBoundary';
import Dashboard from './components/Dashboard';
import BrowseProperties from './components/properties/BrowseProperties';
import AddProperty from './components/properties/AddProperty';
import MyProperties from './components/properties/MyProperties';
// ADD THESE NEW IMPORTS
import ApplicationsDashboard from './components/applications/ApplicationsDashboard';
import TenantApplications from './components/applications/TenantApplications';

// Auth wrapper component
const AuthWrapper = () => {
  const [showRegister, setShowRegister] = useState(false);
  
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      {showRegister ? (
        <RegisterForm onSwitchToLogin={() => setShowRegister(false)} />
      ) : (
        <LoginForm onSwitchToRegister={() => setShowRegister(true)} />
      )}
    </div>
  );
};

// Main app content
const AppContent = () => {
  const { user, loading, isAuthenticated, hasActiveSubscription, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  // Debug: log active tab changes
  React.useEffect(() => {
    console.log('ACTIVE TAB:', activeTab);
  }, [activeTab]);
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // If user exists but has not verified email, show a verification prompt rather than full auth wrapper
    if (user && !user.emailVerified) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
            <h2 className="text-2xl font-bold mb-2">Verify your email</h2>
            <p className="text-gray-700 mb-4">Please check your email for a verification link. You must verify your email before accessing the platform.</p>
            <div className="flex space-x-2 justify-center">
              <button
                onClick={async () => {
                  try {
                    await fetch((import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001') + '/auth/resend-verification', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email: user.email })
                    });
                    window.alert('Verification email resent. Check your inbox.');
                  } catch (err) {
                    console.error('Resend verification failed', err);
                    window.alert('Unable to resend verification email');
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Resend Verification
              </button>
              <button
                onClick={() => {
                  // logout to allow a different account or re-login
                  updateUser(null);
                  window.location.href = '/';
                }}
                className="px-4 py-2 border rounded hover:bg-gray-50"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <AuthWrapper />;
  }

  if (!hasActiveSubscription) {
    return (
      <SubscriptionPrompt 
        onSubscriptionComplete={() => {
          window.location.href = '/';
        }} 
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <div className="w-64 flex-shrink-0">
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
      <main className="flex-1 overflow-auto">
        <div className="p-6">
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'browse' && (
            <ErrorBoundary>
              <BrowseProperties />
            </ErrorBoundary>
          )}
          {activeTab === 'properties' && user?.role === 'landlord' && (
            <ErrorBoundary>
              <MyProperties />
            </ErrorBoundary>
          )}
          {activeTab === 'add-property' && user?.role === 'landlord' && <AddProperty />}
          {/* ADD THESE NEW APPLICATION TABS */}
          {activeTab === 'applications' && user?.role === 'landlord' && <ApplicationsDashboard />}
          {activeTab === 'my-applications' && (user?.role === 'student' || user?.role === 'government_worker' || user?.role === 'family') && <TenantApplications />}
          {activeTab === 'profile' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Profile</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Name</label>
                  <p className="mt-1 text-sm text-gray-900">{user?.name}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email</label>
                  <p className="mt-1 text-sm text-gray-900">{user?.email}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Role</label>
                  <p className="mt-1 text-sm text-gray-900 capitalize">{user?.role?.replace('_', ' ')}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Subscription Status</label>
                  <p className={`mt-1 text-sm capitalize ${user?.subscriptionStatus === 'active' ? 'text-green-600' : 'text-red-600'}`}>{user?.subscriptionStatus}</p>
                </div>
              </div>
            </div>
          )}
          {activeTab === 'subscription' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Subscription</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Status</label>
                  <p className={`mt-1 text-sm capitalize ${user?.subscriptionStatus === 'active' ? 'text-green-600' : 'text-red-600'}`}>{user?.subscriptionStatus}</p>
                </div>
                {user?.subscriptionExpiryDate && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Expires On</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {new Date(user.subscriptionExpiryDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
          }}
        />
      </AuthProvider>
    </Router>
  );
}

export default App;