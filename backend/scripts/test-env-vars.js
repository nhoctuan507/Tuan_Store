/**
 * Script để test environment variables
 * Chạy: node backend/scripts/test-env-vars.js
 */

require('dotenv').config({ path: '.env' });

console.log('='.repeat(60));
console.log('KIỂM TRA ENVIRONMENT VARIABLES');
console.log('='.repeat(60));

const vars = {
  'SQL_SERVER': process.env.SQL_SERVER,
  'SQL_DATABASE': process.env.SQL_DATABASE,
  'SQL_USER': process.env.SQL_USER,
  'GEMINI_API_KEY': process.env.GEMINI_API_KEY ? 
    process.env.GEMINI_API_KEY.substring(0, 15) + '...' : 
    '❌ NOT SET',
  'OPENAI_API_KEY': process.env.OPENAI_API_KEY ? 
    process.env.OPENAI_API_KEY.substring(0, 15) + '...' : 
    '❌ NOT SET',
  'JWT_SECRET': process.env.JWT_SECRET ? 
    process.env.JWT_SECRET.substring(0, 15) + '...' : 
    '❌ NOT SET',
  'NEXT_PUBLIC_APP_URL': process.env.NEXT_PUBLIC_APP_URL,
};

Object.entries(vars).forEach(([key, value]) => {
  const status = value && !value.includes('NOT SET') ? '✅' : '❌';
  console.log(`${status} ${key}: ${value || 'NOT SET'}`);
});

console.log('='.repeat(60));

if (!process.env.GEMINI_API_KEY) {
  console.log('\n⚠️  CẢNH BÁO: GEMINI_API_KEY chưa được set!');
  console.log('Vui lòng thêm vào file .env và restart server.');
} else {
  console.log('\n✅ GEMINI_API_KEY đã được set!');
  console.log('Nếu chatbox vẫn lỗi, hãy restart server: npm run dev');
}

console.log('='.repeat(60));

