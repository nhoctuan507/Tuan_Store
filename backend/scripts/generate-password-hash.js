/**
 * Generate bcrypt hash for password
 * Usage: node scripts/generate-password-hash.js [password]
 */

const bcrypt = require('bcryptjs');

const password = process.argv[2] || 'admin123';

async function generateHash() {
  try {
    const hash = await bcrypt.hash(password, 10);
    console.log('\nPassword:', password);
    console.log('Hash:', hash);
    console.log('\nCopy this hash to use in SQL script or update .env');
    console.log('\nTo verify:');
    console.log(`const bcrypt = require('bcryptjs');`);
    console.log(`bcrypt.compare('${password}', '${hash}').then(result => console.log('Match:', result));`);
  } catch (error) {
    console.error('Error:', error);
  }
}

generateHash();


