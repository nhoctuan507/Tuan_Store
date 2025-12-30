import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';
import { Product } from '@/lib/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const subCategory = searchParams.get('subCategory');
    
    const pool = await getDbConnection();
    const dbRequest = pool.request();
    
    let query = 'SELECT * FROM Products';
    const conditions: string[] = [];
    
    if (category) {
      conditions.push('category = @category');
      dbRequest.input('category', sql.NVarChar, category);
    }
    
    if (subCategory) {
      conditions.push('sub_category = @subCategory');
      dbRequest.input('subCategory', sql.NVarChar, subCategory);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' ORDER BY name';
    
    console.log('Fetching products with query:', query);
    console.log('Category filter:', category || 'none');
    
    const result = await dbRequest.query(query);

    console.log('Products found:', result.recordset.length);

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
    console.error('Error fetching products:', error);
    console.error('Error details:', error.message);
    return NextResponse.json(
      { error: 'Failed to fetch products', details: error.message },
      { status: 500 }
    );
  }
}

