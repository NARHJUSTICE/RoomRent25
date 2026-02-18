import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import LoginForm from './components/auth/LoginForm';
import RegisterForm from './components/auth/RegisterForm';
import VerifyEmail from './components/auth/VerifyEmail';
import ForgotPassword from './components/auth/ForgotPassword';
import ResetPassword from './components/auth/ResetPassword';
import SubscriptionPrompt from './components/subscription/SubscriptionPrompt';
import Navigation from './components/layout/Navigation';
import ErrorBoundary from './components/ErrorBoundary';
import Dashboard from './components/Dashboard';
import BrowseProperties from './components/properties/BrowseProperties';
import AddProperty from './components/properties/AddProperty';
import MyProperties from './components/properties/MyProperties';
import ApplicationsDashboard from './components/applications/ApplicationsDashboard';
import TenantApplications from './components/applications/TenantApplications';
import SubscriptionStatus from './components/subscription/SubscriptionStatus';

// Admin imports
import AdminLayout from './components/admin/AdminLayout';
import AdminDashboard from './components/admin/AdminDashboard';
import UserManagement from './components/admin/UserManagement';
import PaymentManagement from './components/admin/PaymentManagement';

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

// Admin App Component
const AdminApp = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const { user } = useAuth();

  // Redirect if not admin
  if (!user?.isAdmin) {
    return <Navigate to="/" />;
  }

  return (
    <AdminLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      {activeTab === 'dashboard' && <AdminDashboard />}
      {activeTab === 'users' && <UserManagement />}
      {activeTab === 'payments' && <PaymentManagement />}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Admin Settings</h2>
          <p className="text-gray-600">Settings page coming soon...</p>
        </div>
      )}
    </AdminLayout>
  );
};

// Main app content
const AppContent = () => {
  const { user, loading, isAuthenticated, hasActiveSubscription, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Debug: log active tab changes
  React.useEffect(() => {
    console.log('ACTIVE TAB:', activeTab);
  }, [activeTab]);
  
  const navigate = useNavigate();

  // Redirect admin users to admin panel
  useEffect(() => {
    if (user?.isAdmin && window.location.pathname === '/') {
      console.log('👑 Admin user detected, redirecting to admin panel');
      navigate('/admin');
    }
  }, [user, navigate]);

  // Enhanced logout function that clears everything
  const handleLogout = async () => {
    try {
      await logout();
      localStorage.clear();
      sessionStorage.clear();
      document.cookie.split(";").forEach((c) => {
        document.cookie = c
          .replace(/^ +/, "")
          .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
      });
      window.location.href = '/';
    } catch (error) {
      console.error('Logout error:', error);
      window.location.href = '/';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (user && !user.emailVerified) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
            <h2 className="text-2xl font-bold mb-2">Verify your email</h2>
            <p className="text-gray-700 mb-4">Please check your email for a verification link.</p>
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
                onClick={handleLogout}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors"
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

  if (!hasActiveSubscription && !user?.isAdmin) {
    return (
      <SubscriptionPrompt 
        onSubscriptionComplete={() => {
          window.location.href = '/';
        }} 
      />
    );
  }

  // If user is admin, they see the admin panel (redirect handled above)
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
                  <label className="block text-sm font-medium text-gray-700">Admin Status</label>
                  <p className={`mt-1 text-sm ${user?.isAdmin ? 'text-purple-600 font-bold' : 'text-gray-500'}`}>
                    {user?.isAdmin ? 'Yes (Admin)' : 'No'}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email Verified</label>
                  <p className={`mt-1 text-sm ${user?.emailVerified ? 'text-green-600' : 'text-red-600'}`}>
                    {user?.emailVerified ? 'Yes' : 'No'}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Subscription Status</label>
                  <p className={`mt-1 text-sm capitalize ${user?.subscriptionStatus === 'active' ? 'text-green-600' : 'text-red-600'}`}>
                    {user?.subscriptionStatus}
                  </p>
                </div>
              </div>
            </div>
          )}
          {activeTab === 'subscription' && <SubscriptionStatus />}
        </div>
      </main>
    </div>
  );
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          
          {/* Admin routes */}
          <Route path="/admin/*" element={<AdminApp />} />
          
          {/* All other routes go through AppContent */}
          <Route path="/*" element={<AppContent />} />
        </Routes>
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              style: {
                background: '#10B981',
              },
            },
            error: {
              duration: 4000,
              style: {
                background: '#EF4444',
              },
            },
          }}
        />
      </AuthProvider>
    </Router>
  );
}

export default App;