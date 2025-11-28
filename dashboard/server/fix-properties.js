const mongoose = require('mongoose');
require('dotenv').config();

async function fixPropertyPhotos() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/houserenting', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');

    // Get the Property model
    const Property = require('./models/Property');
    
    // Find all properties with photos
    const properties = await Property.find({ photos: { $exists: true, $ne: [] } });
    
    console.log(`📊 Found ${properties.length} properties with photos to fix`);
    
    let fixedCount = 0;
    
    for (const property of properties) {
      const originalPhotos = property.photos;
      const fixedPhotos = property.photos.map(photoPath => {
        // Extract just the filename from full path
        if (photoPath.includes('/')) {
          return photoPath.split('/').pop();
        }
        return photoPath; // Already just a filename
      });
      
      // Only update if photos actually changed
      if (JSON.stringify(originalPhotos) !== JSON.stringify(fixedPhotos)) {
        property.photos = fixedPhotos;
        await property.save();
        fixedCount++;
        console.log(`✅ Fixed property: ${property.title}`);
        console.log(`   Before: ${originalPhotos}`);
        console.log(`   After: ${fixedPhotos}`);
      }
    }
    
    console.log(`\n🎉 Fixed ${fixedCount} properties successfully!`);
    
    if (fixedCount === 0) {
      console.log('✅ All properties already have correct filename format!');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
  }
}

// Run the function
fixPropertyPhotos();