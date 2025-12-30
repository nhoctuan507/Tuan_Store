import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { Product } from '@/lib/types';
import sql from 'mssql';

// GET - Get single product
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    requireAdmin(request);
    
    const pool = await getDbConnection();
    const result = await pool
      .request()
      .input('id', sql.Int, parseInt(params.id))
      .query('SELECT * FROM Products WHERE id = @id');

    if (result.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    const row = result.recordset[0];
    const product: Product = {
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
    };

    return NextResponse.json({ product }, { status: 200 });
  } catch (error: any) {
    if (error.message === 'Unauthorized' || error.message.includes('Forbidden')) {
      return NextResponse.json(
        { error: error.message },
        { status: error.message.includes('Forbidden') ? 403 : 401 }
      );
    }
    console.error('Error fetching product:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product', details: error.message },
      { status: 500 }
    );
  }
}

// PUT - Update product
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    requireAdmin(request);
    
    const body = await request.json();
    const { name, image, price, tags, description, stock, unit_type, base_unit_price, category } = body;

    const pool = await getDbConnection();
    const tagsString = Array.isArray(tags) ? tags.join(',') : tags || '';
    const unitType = unit_type || 'piece';
    const baseUnitPrice = base_unit_price || parseFloat(price);

    const result = await pool
      .request()
      .input('id', sql.Int, parseInt(params.id))
      .input('name', sql.NVarChar, name)
      .input('image', sql.NVarChar, image || '')
      .input('price', sql.Decimal(10, 2), parseFloat(price))
      .input('tags', sql.NVarChar, tagsString)
      .input('description', sql.NVarChar, description || '')
      .input('stock', sql.Int, stock || 100)
      .input('unit_type', sql.NVarChar, unitType)
      .input('base_unit_price', sql.Decimal(10, 2), baseUnitPrice)
      .input('category', sql.NVarChar, category || '')
      .query(`
        UPDATE Products
        SET name = @name,
            image = @image,
            price = @price,
            tags = @tags,
            description = @description,
            stock = @stock,
            unit_type = @unit_type,
            base_unit_price = @base_unit_price,
            category = @category,
            updatedAt = GETDATE()
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.image, INSERTED.price, INSERTED.tags, INSERTED.description, INSERTED.stock, INSERTED.unit_type, INSERTED.base_unit_price, INSERTED.category
        WHERE id = @id
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    const product = result.recordset[0];
    const productResponse: Product = {
      id: product.id,
      name: product.name,
      image: product.image || '/placeholder-product.jpg',
      price: parseFloat(product.price),
      tags: product.tags ? product.tags.split(',') : [],
      description: product.description,
      stock: product.stock,
      unit_type: (product.unit_type || 'piece') as 'kg' | 'gram' | 'liter' | 'ml' | 'piece',
      base_unit_price: product.base_unit_price ? parseFloat(product.base_unit_price) : parseFloat(product.price),
      category: product.category || undefined,
      sub_category: product.sub_category || undefined,
    };

    return NextResponse.json(
      { success: true, product: productResponse },
      { status: 200 }
    );
  } catch (error: any) {
    if (error.message === 'Unauthorized' || error.message.includes('Forbidden')) {
      return NextResponse.json(
        { error: error.message },
        { status: error.message.includes('Forbidden') ? 403 : 401 }
      );
    }
    console.error('Error updating product:', error);
    return NextResponse.json(
      { error: 'Failed to update product', details: error.message },
      { status: 500 }
    );
  }
}

// DELETE - Delete product
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    requireAdmin(request);
    
    const pool = await getDbConnection();
    const result = await pool
      .request()
      .input('id', sql.Int, parseInt(params.id))
      .query('DELETE FROM Products WHERE id = @id');

    if (result.rowsAffected[0] === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Product deleted successfully' },
      { status: 200 }
    );
  } catch (error: any) {
    if (error.message === 'Unauthorized' || error.message.includes('Forbidden')) {
      return NextResponse.json(
        { error: error.message },
        { status: error.message.includes('Forbidden') ? 403 : 401 }
      );
    }
    console.error('Error deleting product:', error);
    return NextResponse.json(
      { error: 'Failed to delete product', details: error.message },
      { status: 500 }
    );
  }
}







