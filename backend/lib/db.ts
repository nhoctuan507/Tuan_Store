import sql from 'mssql';

// Build config based on authentication method
const buildConfig = (): sql.config => {
  // Fix backslash escaping - .env files use \\ for single backslash
  let sqlServer = process.env.SQL_SERVER 
    ? process.env.SQL_SERVER.replace(/\\\\/g, '\\') // Replace \\ with \
    : 'localhost\\SQLEXPRESS02';

  // Try using localhost instead of computer name for better compatibility
  // Replace computer name with localhost if it's a local connection
  if (sqlServer.includes('LAPTOP-8OQB2AMK')) {
    sqlServer = sqlServer.replace('LAPTOP-8OQB2AMK', 'localhost');
  }

  // Parse server name to extract host and instance
  const serverParts = sqlServer.split('\\');
  const hostName = serverParts[0] || 'localhost';
  const instanceName = serverParts[1] || null;

  // For named instances, mssql requires instanceName in options
  // But we also need to handle the case where Browser can't find the port
  const baseConfig: any = {
    server: hostName, // Just host name
    database: process.env.SQL_DATABASE || 'GroceryAI',
    options: {
      encrypt: process.env.SQL_ENCRYPT === 'true',
      trustServerCertificate: process.env.SQL_TRUST_CERTIFICATE === 'true',
      enableArithAbort: true,
      useUTC: false,
      abortTransactionOnError: false,
      enableImplicitTransactions: false,
      // Specify instance name in options
      ...(instanceName && { instanceName: instanceName }),
    },
    connectionTimeout: 60000, // 60 seconds
    requestTimeout: 60000, // 60 seconds
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000
    }
  };

  // Use Windows Authentication if no user/password provided
  const sqlUser = process.env.SQL_USER?.trim() || '';
  const sqlPassword = process.env.SQL_PASSWORD?.trim() || '';

  // Only use SQL Authentication if both user and password are provided and not empty
  if (sqlUser && sqlPassword && sqlUser.length > 0 && sqlPassword.length > 0) {
    baseConfig.user = sqlUser;
    baseConfig.password = sqlPassword;
    // Explicitly disable Windows Authentication
    baseConfig.options.trustedConnection = false;
    console.log('Using SQL Authentication with user:', sqlUser);
  } else {
    // Windows Authentication - explicitly do NOT set user/password
    // Remove any user/password properties if they exist
    delete baseConfig.user;
    delete baseConfig.password;
    // For Windows Authentication, set trustedConnection to true
    baseConfig.options.trustedConnection = true;
    console.log('Using Windows Authentication (trustedConnection: true)');
  }

  return baseConfig;
};

const config = buildConfig();

// Log config for debugging (without password)
console.log('Database config:', {
  server: config.server,
  database: config.database,
  instanceName: config.options?.instanceName,
  trustedConnection: config.options?.trustedConnection,
  hasUser: !!config.user,
  hasPassword: !!config.password
});

let pool: sql.ConnectionPool | null = null;

export async function getDbConnection(): Promise<sql.ConnectionPool> {
  // Check if pool exists and is connected
  if (pool && pool.connected) {
    return pool;
  }

  // Close existing pool if disconnected
  if (pool && !pool.connected) {
    try {
      await pool.close();
    } catch (e) {
      // Ignore close errors
    }
    pool = null;
  }

  try {
    pool = await sql.connect(config);
    console.log('Connected to SQL Server:', config.server);
    return pool;
  } catch (error: any) {
    console.error('Database connection error:', error);
    console.error('Config used:', {
      server: config.server,
      database: config.database,
      instanceName: config.options?.instanceName,
      trustedConnection: config.options?.trustedConnection,
      hasUser: !!config.user,
      hasPassword: !!config.password
    });
    pool = null;
    
    // Provide helpful error message
    if (error.code === 'ETIMEOUT') {
      throw new Error(`Không thể kết nối đến SQL Server: ${config.server}. Vui lòng kiểm tra SQL Server đang chạy.`);
    }
    throw error;
  }
}

export async function closeDbConnection(): Promise<void> {
  if (pool) {
    await pool.close();
    pool = null;
  }
}
