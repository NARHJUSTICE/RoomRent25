require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

// Import routes
const authRoutes = require('./routes/auth');
const propertyRoutes = require('./routes/properties');
const subscriptionRoutes = require('./routes/subscriptions');
const uploadRoutes = require('./routes/upload');
const applicationRoutes = require('./routes/applications');
const adminRoutes = require('./routes/admin'); // ✅ ADD ADMIN ROUTES

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// ✅ FIXED CORS CONFIGURATION - ADDED PATCH METHOD
app.use(cors({
  origin: ['http://localhost:5173', 'https://localhost:5173'], // Added HTTPS
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'], // ✅ ADDED PATCH
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'] // ✅ ADDED X-Requested-With
}));

app.use(express.json());
// Serve only public uploads that are safe to expose (profiles & property media)
app.use('/uploads/profiles', express.static('uploads/profiles', {
  dotfiles: 'allow',
  setHeaders: (res, path) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    if (path.endsWith('.jpg') || path.endsWith('.png') || path.endsWith('.webp')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

app.use('/uploads/properties', express.static('uploads/properties', {
  dotfiles: 'allow',
  setHeaders: (res, path) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    if (path.endsWith('.jpg') || path.endsWith('.png') || path.endsWith('.webp')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

// IMPORTANT: We deliberately do NOT expose /uploads/documents publicly to protect ID proofs.
// Documents (ID proofs) must be accessed through authenticated endpoints (see /api/applications/:id/id-proof/download)

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/admin', adminRoutes); // ✅ ADD ADMIN ROUTES

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/houserenting', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});