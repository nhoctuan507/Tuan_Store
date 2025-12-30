import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';
import { Product } from '@/lib/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    
    if (!query || query.trim() === '') {
      return NextResponse.json({ products: [] }, { status: 200 });
    }

    const pool = await getDbConnection();
    const searchTerm = `%${query.trim()}%`;
    
    const result = await pool
      .request()
      .input('searchTerm', sql.NVarChar, searchTerm)
      .query(`
        SELECT TOP 20 *
        FROM Products
        WHERE name LIKE @searchTerm
           OR description LIKE @searchTerm
           OR tags LIKE @searchTerm
        ORDER BY 
          CASE 
            WHEN name LIKE @searchTerm THEN 1
            WHEN tags LIKE @searchTerm THEN 2
            ELSE 3
          END,
          name
      `);

    const products: Product[] = result.recordset.map((row: any) => ({
      id: row.id,
      name: row.name,
      image: row.image || '/placeholder-product.jpg',
      price: parseFloat(row.price),
      tags: row.tags ? row.tags.split(',').map((tag: string) => tag.trim()) : [],
      description: row.description,
      stock: row.stock,
      unit_type: (row.unit_type || 'piece') as 'kg' | 'gram' | 'liter' | 'ml' | 'piece',
      base_unit_price: row.base_unit_price ? parseFloat(row.base_unit_price) : parseFloat(row.price),
      category: row.category || undefined,
      sub_category: row.sub_category || undefined,
      calories_per_100g: row.calories_per_100g ? parseFloat(row.calories_per_100g) : undefined,
    }));

    return NextResponse.json({ products }, { status: 200 });
  } catch (error: any) {
    console.error('Error searching products:', error);
    return NextResponse.json(
      { error: 'Failed to search products', details: error.message },
      { status: 500 }
    );
  }
}


