import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';

export async function GET(request: NextRequest) {
  try {
    const pool = await getDbConnection();
    
    // Get distinct categories with product count
    const result = await pool
      .request()
      .query(`
        SELECT 
          category,
          COUNT(*) as product_count
        FROM Products
        WHERE category IS NOT NULL AND category != ''
        GROUP BY category
        ORDER BY category
      `);

    const categories = result.recordset.map((row: any) => ({
      name: row.category,
      count: row.product_count,
    }));

    return NextResponse.json({ categories }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories', details: error.message },
      { status: 500 }
    );
  }
}



