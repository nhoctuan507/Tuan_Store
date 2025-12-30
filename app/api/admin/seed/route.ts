import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';
import fs from 'fs';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const pool = await getDbConnection();
    
    // Read seed SQL file
    const seedPath = path.join(process.cwd(), 'scripts', 'seed-data.sql');
    const seedSql = fs.readFileSync(seedPath, 'utf-8');
    
    // Execute seed script
    // Note: mssql doesn't support GO statements, so we split by GO
    const statements = seedSql
      .split(/GO\s*/i)
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('USE'));

    for (const statement of statements) {
      if (statement.trim()) {
        try {
          await pool.request().query(statement);
        } catch (err: any) {
          // Ignore errors for statements that might fail (like DELETE on empty table)
          if (!err.message.includes('Cannot delete')) {
            console.warn('Statement warning:', err.message);
          }
        }
      }
    }

    // Verify seed
    const result = await pool.request().query('SELECT COUNT(*) as count FROM Products');
    const count = result.recordset[0].count;

    return NextResponse.json(
      { 
        success: true, 
        message: `Seed completed successfully. ${count} products inserted.` 
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error seeding database:', error);
    
    // Provide more detailed error information
    let errorMessage = error.message || 'Unknown error';
    let errorDetails = '';
    
    if (error.code === 'ETIMEOUT' || error.code === 'ECONNREFUSED') {
      errorDetails = 'Cannot connect to SQL Server. Please check: 1) SQL Server is running, 2) Connection string in .env file, 3) Firewall settings';
    } else if (error.message?.includes('Invalid object name')) {
      errorDetails = 'Database or table does not exist. Please run scripts/init-db.sql first in SQL Server Management Studio.';
    } else if (error.message?.includes('ENOENT')) {
      errorDetails = 'Seed SQL file not found. Please ensure scripts/seed-data.sql exists.';
    }
    
    return NextResponse.json(
      { 
        error: 'Failed to seed database', 
        message: errorMessage,
        details: errorDetails || errorMessage,
        hint: 'Make sure: 1) Database is created (run init-db.sql), 2) SQL Server is running, 3) .env file is configured correctly'
      },
      { status: 500 }
    );
  }
}

