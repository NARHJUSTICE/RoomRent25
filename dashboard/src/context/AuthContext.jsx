// src/context/AuthContext.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Cookies from 'js-cookie';
import toast from 'react-hot-toast';
import { AuthContext } from './AuthContextInstance';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(Cookies.get('token'));

  // FIXED: Hardcode to port 5001 since that's where server runs
  const API_BASE_URL = 'http://localhost:5001/api';
  console.log('🔍 [AUTH DEBUG] Using API_BASE_URL:', API_BASE_URL);

  // Create axios instance with base configuration
  const authAxios = axios.create({
    baseURL: API_BASE_URL,
  });

  // Set up axios defaults for both default axios and authAxios
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      authAxios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
      delete authAxios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  // Load user on mount
  useEffect(() => {
    const loadUser = async () => {
      if (token) {
        try {
          const response = await authAxios.get('/auth/me');
          const serverUser = response.data.user;
          
          // Defensive: enforce expiry on the client so UI updates immediately
          if (serverUser?.subscriptionExpiryDate) {
            const expiry = new Date(serverUser.subscriptionExpiryDate).getTime();
            if (!Number.isFinite(expiry) || expiry <= Date.now()) {
              serverUser.subscriptionStatus = 'expired';
            }
          }
          
          // Ensure isAdmin is set (default to false if not present)
          if (serverUser && serverUser.isAdmin === undefined) {
            serverUser.isAdmin = false;
          }
          
          setUser(serverUser);
          console.log('👤 [AUTH] User loaded:', { 
            name: serverUser.name, 
            email: serverUser.email, 
            role: serverUser.role,
            isAdmin: serverUser.isAdmin 
          });
        } catch (error) {
          console.error('Failed to load user:', error);
          logout();
        }
      }
      setLoading(false);
    };

    loadUser();
  }, [token]);

  const login = async (email, password) => {
    try {
      console.log('🔍 [LOGIN DEBUG] Attempting login for:', email);
      console.log('🔍 [LOGIN DEBUG] Using API URL:', API_BASE_URL + '/auth/login');
      
      const response = await authAxios.post('/auth/login', {
        email,
        password
      });

      console.log('✅ [LOGIN DEBUG] Login successful:', response.data);
      
      const { token: newToken, user: userData } = response.data;
      
      // client-side expiry enforcement
      if (userData?.subscriptionExpiryDate) {
        const expiry = new Date(userData.subscriptionExpiryDate).getTime();
        if (!Number.isFinite(expiry) || expiry <= Date.now()) {
          userData.subscriptionStatus = 'expired';
        }
      }
      
      // Ensure isAdmin is set (default to false if not present)
      if (userData && userData.isAdmin === undefined) {
        userData.isAdmin = false;
      }
      
      setToken(newToken);
      setUser(userData);
      Cookies.set('token', newToken, { expires: 7 });
      
      console.log('👤 [AUTH] User logged in:', { 
        name: userData.name, 
        email: userData.email, 
        role: userData.role,
        isAdmin: userData.isAdmin 
      });
      
      toast.success('Login successful!');
      return { success: true };
    } catch (error) {
      console.error('❌ [LOGIN DEBUG] Login error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        config: error.config
      });
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const register = async (userData) => {
    try {
      const response = await authAxios.post('/auth/register', userData);
      
      const { token: newToken, user: newUser } = response.data;
      
      if (newUser?.subscriptionExpiryDate) {
        const expiry = new Date(newUser.subscriptionExpiryDate).getTime();
        if (!Number.isFinite(expiry) || expiry <= Date.now()) {
          newUser.subscriptionStatus = 'expired';
        }
      }
      
      // Ensure isAdmin is set (default to false for new users)
      if (newUser && newUser.isAdmin === undefined) {
        newUser.isAdmin = false;
      }
      
      setToken(newToken);
      setUser(newUser);
      Cookies.set('token', newToken, { expires: 7 });
      
      toast.success('Registration successful!');
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      // Call backend logout endpoint if it exists
      if (token) {
        await authAxios.post('/auth/logout');
      }
    } catch (error) {
      console.log('Backend logout optional - frontend cleared anyway');
    } finally {
      // Clear all frontend state
      setToken(null);
      setUser(null);
      
      // Clear all cookies
      Cookies.remove('token');
      
      // Clear localStorage and sessionStorage
      localStorage.clear();
      sessionStorage.clear();
      
      // Clear axios headers
      delete axios.defaults.headers.common['Authorization'];
      delete authAxios.defaults.headers.common['Authorization'];
      
      // Clear any other cookies (cross-site)
      document.cookie.split(";").forEach((c) => {
        document.cookie = c
          .replace(/^ +/, "")
          .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
      });
      
      toast.success('Logged out successfully');
      
      // Redirect to login page after a short delay
      setTimeout(() => {
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }, 100);
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  // Method to get authenticated axios instance for file uploads
  const getAuthHeaders = () => {
    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'multipart/form-data'
    };
  };

  const subscriptionIsActive = (u) => {
    if (!u) return false;
    if (u.subscriptionStatus !== 'active') return false;
    if (!u.subscriptionExpiryDate) return false;
    const expiry = new Date(u.subscriptionExpiryDate).getTime();
    return Number.isFinite(expiry) && expiry > Date.now();
  };

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    updateUser,
    getAuthHeaders,
    authAxios,
    // Only treat as authenticated for platform access when email is verified
    isAuthenticated: !!user && !!user.emailVerified,
    hasActiveSubscription: subscriptionIsActive(user)
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};