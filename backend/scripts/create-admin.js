/**
 * Script to create admin user
 * Run with: node scripts/create-admin.js
 * 
 * This will create an admin user with:
 * Email: admin@groceryai.com
 * Password: admin123
 * 
 * IMPORTANT: Change the password after first login!
 */

const sql = require('mssql');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Fix backslash escaping - .env files use \\ for single backslash
const sqlServer = process.env.SQL_SERVER 
  ? process.env.SQL_SERVER.replace(/\\\\/g, '\\') // Replace \\ with \
  : 'localhost\\SQLEXPRESS02';

const config = {
  server: sqlServer,
  database: process.env.SQL_DATABASE || 'GroceryAI',
  options: {
    encrypt: process.env.SQL_ENCRYPT === 'true',
    trustServerCertificate: process.env.SQL_TRUST_CERTIFICATE === 'true',
    enableArithAbort: true,
  },
  connectionTimeout: 30000, // 30 seconds
  requestTimeout: 30000,
};

// Use Windows Authentication if no user/password provided
const sqlUser = process.env.SQL_USER?.trim();
const sqlPassword = process.env.SQL_PASSWORD?.trim();

if (sqlUser && sqlPassword) {
  config.user = sqlUser;
  config.password = sqlPassword;
} else {
  config.options.trustedConnection = true;
}

async function createAdmin() {
  try {
    console.log('Connecting to database...');
    console.log('Server:', config.server);
    console.log('Database:', config.database);
    console.log('Using Windows Authentication:', !config.user);
    
    if (!process.env.SQL_SERVER) {
      console.warn('\n⚠️  WARNING: SQL_SERVER not found in .env file!');
      console.warn('Using default: localhost\\SQLEXPRESS02');
      console.warn('Please create .env file from env.example and set SQL_SERVER correctly.\n');
    } else {
      console.log('SQL_SERVER from .env:', process.env.SQL_SERVER);
      console.log('Parsed server:', config.server);
    }
    
    const pool = await sql.connect(config);
    console.log('Connected successfully!');

    const email = 'admin@groceryai.com';
    const password = 'admin123';
    const name = 'Admin User';
    const hashedPassword = await bcrypt.hash(password, 10);

    // Check if admin already exists
    const checkResult = await pool
      .request()
      .input('email', sql.NVarChar, email)
      .query('SELECT id FROM Users WHERE email = @email');

    if (checkResult.recordset.length > 0) {
      console.log('Admin user already exists. Updating password...');
      await pool
        .request()
        .input('email', sql.NVarChar, email)
        .input('password', sql.NVarChar, hashedPassword)
        .query('UPDATE Users SET password = @password WHERE email = @email');
      console.log('Admin password updated successfully!');
    } else {
      console.log('Creating admin user...');
      await pool
        .request()
        .input('email', sql.NVarChar, email)
        .input('password', sql.NVarChar, hashedPassword)
        .input('name', sql.NVarChar, name)
        .query(`
          INSERT INTO Users (email, password, name, role)
          VALUES (@email, @password, @name, 'admin')
        `);
      console.log('Admin user created successfully!');
    }

    console.log('\nAdmin credentials:');
    console.log('Email:', email);
    console.log('Password:', password);
    console.log('\n⚠️  IMPORTANT: Change the password after first login!');

    await pool.close();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error connecting to database:');
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    
    if (error.code === 'ETIMEOUT') {
      console.error('\n💡 Troubleshooting:');
      console.error('1. Check if SQL Server is running');
      console.error('2. Verify SQL_SERVER in .env file is correct:', config.server);
      console.error('3. Check SQL Server Browser service is running');
      console.error('4. Try connecting with SQL Server Management Studio first');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('\n💡 Troubleshooting:');
      console.error('1. SQL Server might not be running');
      console.error('2. Check firewall settings');
      console.error('3. Verify server name:', config.server);
    }
    
    process.exit(1);
  }
}

createAdmin();

