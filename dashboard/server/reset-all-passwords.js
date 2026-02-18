require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const User = require('./models/User');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/houserenting';

async function main() {
  const defaultPassword = process.argv[2] || process.env.DEFAULT_PASSWORD || 'ChangeMe123!';
  console.log('⚠️  reset-all-passwords running. Default password:', defaultPassword);
  console.log('Connect:', MONGODB_URI);

  await mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Connected to MongoDB');

  const report = {
    startedAt: new Date().toISOString(),
    totalUsers: 0,
    resetCount: 0,
    skipped: 0,
    details: []
  };

  const cursor = User.find({}).cursor();
  for (let user = await cursor.next(); user != null; user = await cursor.next()) {
    report.totalUsers++;
    try {
      const hash = user.password;
      const needsReset = !User.isValidBcryptHash(hash);
      if (needsReset) {
        // Hash default password and update directly
        const salt = await bcrypt.genSalt(12);
        const hashed = await bcrypt.hash(defaultPassword, salt);
        await User.updateOne({ _id: user._id }, { $set: { password: hashed, passwordMigratedAt: new Date() } });
        report.resetCount++;
        report.details.push({ id: user._id.toString(), email: user.email, action: 'reset', reason: 'malformed-or-missing-hash' });
        console.log('✅ Reset password for', user.email);
      } else {
        report.skipped++;
      }
    } catch (e) {
      console.error('❌ Error processing user', user.email, e);
      report.details.push({ id: user._id.toString(), email: user.email, action: 'error', error: String(e) });
    }
  }

  report.finishedAt = new Date().toISOString();
  const outFile = path.join(process.cwd(), 'reset-passwords-report-' + Date.now() + '.json');
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log('Report written to', outFile);
  console.log('Summary:', { total: report.totalUsers, reset: report.resetCount, skipped: report.skipped });

  await mongoose.disconnect();
  console.log('Disconnected. Completed.');
}

main().catch(err => {
  console.error('Fatal error', err);
  process.exit(1);
});
