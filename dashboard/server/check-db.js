const mongoose = require('mongoose');
require('dotenv').config();

async function checkProperties() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/houserenting', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Get the Property model
    const Property = require('./models/Property');

    // Find all properties
    const properties = await Property.find({}, 'title photos rentPrice');
    
    console.log('\n📋 PROPERTIES IN DATABASE:');
    console.log('==========================');

    if (properties.length === 0) {
      console.log('❌ No properties found in database!');
      return;
    }

    properties.forEach((property, index) => {
      console.log(`\n${index + 1}. ${property.title}`);
      console.log(`   Price: $${property.rentPrice}`);
      console.log(`   Photos: ${property.photos ? property.photos.length : 0} images`);
      if (property.photos && property.photos.length > 0) {
        console.log(`   Photo filenames:`, property.photos);
      } else {
        console.log(`   ❌ No photos in this property`);
      }
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ Database connection closed');
  }
}

checkProperties();