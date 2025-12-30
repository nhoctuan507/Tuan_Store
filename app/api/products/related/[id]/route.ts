import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { Product } from '@/lib/types';
import sql from 'mssql';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const productId = parseInt(params.id);
    const pool = await getDbConnection();
    
    // First, get the current product to find its category and tags
    const productResult = await pool
      .request()
      .input('id', sql.Int, productId)
      .query('SELECT * FROM Products WHERE id = @id');

    if (productResult.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    const currentProduct = productResult.recordset[0];
    const category = currentProduct.category;
    const subCategory = currentProduct.sub_category;

    // Find related products: prioritize same sub_category, then same category
    let relatedQuery = '';
    const relatedRequest = pool.request().input('id', sql.Int, productId);

    if (subCategory) {
      // Prioritize products with the same sub_category
      relatedQuery = `
        SELECT TOP 8 *
        FROM Products
        WHERE id != @id
        AND (
          sub_category = @subCategory
          ${category ? `OR (category = @category AND sub_category IS NULL)` : ''}
        )
        ORDER BY 
          CASE WHEN sub_category = @subCategory THEN 0 ELSE 1 END,
          name
      `;
      relatedRequest.input('subCategory', sql.NVarChar, subCategory);
      if (category) {
        relatedRequest.input('category', sql.NVarChar, category);
      }
    } else if (category) {
      // If no sub_category, use category
      relatedQuery = `
        SELECT TOP 8 *
        FROM Products
        WHERE id != @id
        AND category = @category
        ORDER BY name
      `;
      relatedRequest.input('category', sql.NVarChar, category);
    } else {
      // If no sub_category and no category, just get random products
      relatedQuery = `
        SELECT TOP 8 *
        FROM Products
        WHERE id != @id
        ORDER BY NEWID()
      `;
    }

    const relatedResult = await relatedRequest.query(relatedQuery);

    const relatedProducts: Product[] = relatedResult.recordset.map((row: any) => ({
      id: row.id,
      name: row.name,
      image: row.image || '/placeholder-product.jpg',
      price: parseFloat(row.price),
      tags: row.tags ? row.tags.split(',') : [],
      description: row.description,
      stock: row.stock,
      unit_type: (row.unit_type || 'piece') as 'kg' | 'gram' | 'liter' | 'ml' | 'piece',
      base_unit_price: row.base_unit_price ? parseFloat(row.base_unit_price) : parseFloat(row.price),
      category: row.category || undefined,
      sub_category: row.sub_category || undefined,
    }));

    return NextResponse.json({ products: relatedProducts }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching related products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch related products', details: error.message },
      { status: 500 }
    );
  }
}

