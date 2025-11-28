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

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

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
              setUser(serverUser);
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
      const response = await authAxios.post('/auth/login', {
        email,
        password
      });

      const { token: newToken, user: userData } = response.data;
      // client-side expiry enforcement
      if (userData?.subscriptionExpiryDate) {
        const expiry = new Date(userData.subscriptionExpiryDate).getTime();
        if (!Number.isFinite(expiry) || expiry <= Date.now()) {
          userData.subscriptionStatus = 'expired';
        }
      }
      setToken(newToken);
      setUser(userData);
      Cookies.set('token', newToken, { expires: 7 });
      
      toast.success('Login successful!');
      return { success: true };
    } catch (error) {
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

  const logout = () => {
    setToken(null);
    setUser(null);
    Cookies.remove('token');
    delete axios.defaults.headers.common['Authorization'];
    delete authAxios.defaults.headers.common['Authorization'];
    toast.success('Logged out successfully');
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