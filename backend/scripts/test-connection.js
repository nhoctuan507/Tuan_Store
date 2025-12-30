/**
 * Test SQL Server connection
 * Run with: node scripts/test-connection.js
 */

const sql = require('mssql');
require('dotenv').config();

const sqlServer = process.env.SQL_SERVER 
  ? process.env.SQL_SERVER.replace(/\\\\/g, '\\')
  : 'localhost\\SQLEXPRESS02';

// Try different connection strings
const configs = [
  {
    name: 'Original config',
    server: sqlServer,
    database: process.env.SQL_DATABASE || 'GroceryAI',
    options: {
      encrypt: process.env.SQL_ENCRYPT === 'true',
      trustServerCertificate: process.env.SQL_TRUST_CERTIFICATE === 'true',
      enableArithAbort: true,
    },
    connectionTimeout: 10000,
  },
  {
    name: 'Localhost config',
    server: 'localhost\\SQLEXPRESS02',
    database: process.env.SQL_DATABASE || 'GroceryAI',
    options: {
      encrypt: process.env.SQL_ENCRYPT === 'true',
      trustServerCertificate: process.env.SQL_TRUST_CERTIFICATE === 'true',
      enableArithAbort: true,
    },
    connectionTimeout: 10000,
  },
  {
    name: 'With port (default 1433)',
    server: 'localhost,1433',
    database: process.env.SQL_DATABASE || 'GroceryAI',
    options: {
      encrypt: process.env.SQL_ENCRYPT === 'true',
      trustServerCertificate: process.env.SQL_TRUST_CERTIFICATE === 'true',
      enableArithAbort: true,
    },
    connectionTimeout: 10000,
  },
];

// Use Windows Authentication
configs.forEach(config => {
  const sqlUser = process.env.SQL_USER?.trim();
  const sqlPassword = process.env.SQL_PASSWORD?.trim();
  
  if (sqlUser && sqlPassword) {
    config.user = sqlUser;
    config.password = sqlPassword;
  } else {
    config.options.trustedConnection = true;
  }
});

async function testConnection() {
  for (const config of configs) {
    console.log(`\n🔍 Testing: ${config.name}`);
    console.log(`   Server: ${config.server}`);
    
    try {
      const pool = await sql.connect(config);
      console.log(`   ✅ SUCCESS! Connected to ${config.database}`);
      
      // Test query
      const result = await pool.request().query('SELECT @@VERSION as version');
      console.log(`   ✅ Query executed successfully`);
      
      await pool.close();
      console.log(`\n✅ Use this config: ${config.name}`);
      console.log(`   Server: ${config.server}`);
      return;
    } catch (error) {
      console.log(`   ❌ Failed: ${error.message}`);
    }
  }
  
  console.log('\n❌ All connection attempts failed.');
  console.log('\n💡 Try:');
  console.log('1. Open SQL Server Management Studio');
  console.log('2. Connect to: LAPTOP-8OQB2AMK\\SQLEXPRESS02');
  console.log('3. If SSMS works, check firewall settings');
  console.log('4. Try running PowerShell as Administrator and start SQL Server Browser');
}

testConnection().catch(console.error);


