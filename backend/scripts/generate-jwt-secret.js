/**
 * Script để generate JWT Secret ngẫu nhiên
 * Chạy: node backend/scripts/generate-jwt-secret.js
 */

const crypto = require('crypto');

// Tạo JWT secret ngẫu nhiên (32 bytes = 256 bits)
const jwtSecret = crypto.randomBytes(32).toString('base64');

console.log('='.repeat(60));
console.log('JWT_SECRET đã được tạo:');
console.log('='.repeat(60));
console.log(jwtSecret);
console.log('='.repeat(60));
console.log('\n📝 Copy dòng trên và thêm vào file .env:');
console.log(`JWT_SECRET=${jwtSecret}`);
console.log('\n⚠️  LƯU Ý:');
console.log('- Giữ bí mật JWT_SECRET này');
console.log('- KHÔNG commit vào Git');
console.log('- Đổi JWT_SECRET khi deploy production');
console.log('='.repeat(60));

