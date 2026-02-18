// emergency-fix.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

// Configuration
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/houserenting';
const TEMP_PASSWORD = 'TempPass123!'; // Users will use this to login
const AFFECTED_USERS = [
  'justicenarh9@gmail.com',
  'gyabengmonica31@gmail.com'
];

async function fixUsers() {
  console.log('🔧 EMERGENCY PASSWORD FIX SCRIPT');
  console.log('================================');
  console.log(`📧 Affected users: ${AFFECTED_USERS.join(', ')}`);
  console.log(`🔑 Temporary password: ${TEMP_PASSWORD}`);
  console.log('');

  try {
    // Connect to MongoDB
    console.log('📡 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('✅ Connected to MongoDB');

    // Get User model
    const User = require('./models/User');
    
    const results = {
      timestamp: new Date().toISOString(),
      totalProcessed: 0,
      successful: 0,
      failed: 0,
      details: []
    };

    // Process each affected user
    for (const email of AFFECTED_USERS) {
      console.log(`\n📧 Processing: ${email}`);
      
      try {
        // Find user
        const user = await User.findOne({ email });
        
        if (!user) {
          console.log(`❌ User not found: ${email}`);
          results.failed++;
          results.details.push({
            email,
            status: 'failed',
            reason: 'User not found'
          });
          continue;
        }

        console.log(`✅ User found: ${user._id}`);
        console.log(`🔍 Old hash starts with: ${user.password ? user.password.substring(0, 20) : 'none'}`);

        // Generate new bcrypt hash
        const salt = await bcrypt.genSalt(12);
        const hashed = await bcrypt.hash(TEMP_PASSWORD, salt);
        
        // Update user
        await User.updateOne(
          { _id: user._id },
          {
            $set: {
              password: hashed,
              passwordMigratedAt: new Date()
            }
          }
        );

        console.log(`✅ Password updated successfully`);
        console.log(`🔐 New hash starts with: ${hashed.substring(0, 20)}`);
        
        // Verify the new password works
        const verifyUser = await User.findOne({ email });
        const verifyCompare = await bcrypt.compare(TEMP_PASSWORD, verifyUser.password);
        console.log(`🔍 Verification test: ${verifyCompare ? 'PASSED ✓' : 'FAILED ✗'}`);
        
        results.successful++;
        results.details.push({
          email,
          status: 'success',
          userId: user._id.toString(),
          oldHashPrefix: user.password ? user.password.substring(0, 20) : 'none',
          newHashPrefix: hashed.substring(0, 20)
        });

      } catch (error) {
        console.error(`❌ Error processing ${email}:`, error.message);
        results.failed++;
        results.details.push({
          email,
          status: 'error',
          error: error.message
        });
      }
      
      results.totalProcessed++;
    }

    // Generate report
    console.log('\n📊 FINAL REPORT');
    console.log('===============');
    console.log(`Total processed: ${results.totalProcessed}`);
    console.log(`Successful: ${results.successful}`);
    console.log(`Failed: ${results.failed}`);

    // Save report to file
    const reportFile = path.join(__dirname, `emergency-fix-report-${Date.now()}.json`);
    fs.writeFileSync(reportFile, JSON.stringify(results, null, 2));
    console.log(`\n📄 Report saved to: ${reportFile}`);

    // Disconnect
    await mongoose.disconnect();
    console.log('\n✅ Script completed');

  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
}

// Run the script
fixUsers();