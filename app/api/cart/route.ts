import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';
import { CartItem, Product, UnitType } from '@/lib/types';
import { cookies } from 'next/headers';
import { calculatePrice } from '@/lib/price-calculator';

function getSessionId(): string {
  const cookieStore = cookies();
  let sessionId = cookieStore.get('cart_session')?.value;
  
  if (!sessionId) {
    sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    cookieStore.set('cart_session', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
  }
  
  return sessionId;
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = getSessionId();
    const pool = await getDbConnection();
    
    const result = await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .query(`
        SELECT c.*, p.name, p.image, p.price, p.tags, p.description, p.stock, p.unit_type, p.base_unit_price
        FROM Cart c
        INNER JOIN Products p ON c.productId = p.id
        WHERE c.sessionId = @sessionId
      `);

    const items: CartItem[] = result.recordset.map((row: any) => ({
      productId: row.productId,
      quantity: row.quantity,
      weight_value: row.weight_value ? parseFloat(row.weight_value) : undefined,
      weight_unit: row.weight_unit as UnitType | undefined,
      calculated_price: row.calculated_price ? parseFloat(row.calculated_price) : undefined,
      product: {
        id: row.productId,
        name: row.name,
        image: row.image || '/placeholder-product.jpg',
        price: parseFloat(row.price),
        tags: row.tags ? row.tags.split(',') : [],
        description: row.description,
        stock: row.stock,
        unit_type: (row.unit_type || 'piece') as UnitType,
        base_unit_price: row.base_unit_price ? parseFloat(row.base_unit_price) : parseFloat(row.price),
      },
    }));

    return NextResponse.json({ items }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching cart:', error);
    return NextResponse.json(
      { error: 'Failed to fetch cart', details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let productId: any;
  let quantity: any;
  let weight_value: any;
  let weight_unit: any;
  
  try {
    const sessionId = getSessionId();
    try {
      const body = await request.json();
      productId = body.productId;
      quantity = body.quantity;
      weight_value = body.weight_value;
      weight_unit = body.weight_unit;
    } catch (parseError: any) {
      console.error('Error parsing request body:', parseError);
      return NextResponse.json(
        { error: 'Invalid request body', details: parseError.message },
        { status: 400 }
      );
    }

    if (!productId) {
      return NextResponse.json(
        { error: 'productId is required' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();
    
    // Get product info to determine unit_type and calculate price
    const productResult = await pool
      .request()
      .input('productId', sql.Int, productId)
      .query('SELECT * FROM Products WHERE id = @productId');

    if (productResult.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    const product = productResult.recordset[0];
    const unitType = (product.unit_type || 'piece') as UnitType;
    const baseUnitPrice = product.base_unit_price ? parseFloat(product.base_unit_price) : parseFloat(product.price);

    // Validate baseUnitPrice
    if (isNaN(baseUnitPrice) || baseUnitPrice <= 0) {
      console.error('Invalid baseUnitPrice:', { 
        base_unit_price: product.base_unit_price, 
        price: product.price,
        productId 
      });
      return NextResponse.json(
        { error: 'Invalid product price configuration' },
        { status: 500 }
      );
    }

    // Validate and calculate price based on product type
    let calculatedPrice: number;
    let finalQuantity: number = 0; // Default to 0 for weight/volume products
    let finalWeightValue: number | null = null;
    let finalWeightUnit: string | null = null;

    if (unitType === 'piece') {
      // Piece-based product
      const numQuantity = typeof quantity === 'string' ? parseFloat(quantity) : quantity;
      if (!numQuantity || numQuantity <= 0 || isNaN(numQuantity)) {
        return NextResponse.json(
          { error: 'Quantity is required for piece-based products' },
          { status: 400 }
        );
      }
      finalQuantity = numQuantity;
      
      // Kiểm tra trứng - base_unit_price là giá cho 10 quả (hoặc 20 quả cho trứng cút)
      const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                    (product.category && product.category.includes('Trứng')) ||
                    product.name.toLowerCase().includes('trứng');
      
      if (isEgg) {
        // Trứng cút: chia cho 20, các loại trứng khác: chia cho 10
        const eggsPerPack = product.name.toLowerCase().includes('cút') ? 20 : 10;
        const pricePerEgg = baseUnitPrice / eggsPerPack;
        calculatedPrice = pricePerEgg * numQuantity;
      } else {
        calculatedPrice = calculatePrice(baseUnitPrice, unitType, undefined, undefined, numQuantity);
      }
    } else {
      // Weight/volume-based product - quantity should be 0
      finalQuantity = 0;
      const numWeightValue = typeof weight_value === 'string' ? parseFloat(weight_value) : weight_value;
      if (!numWeightValue || numWeightValue <= 0 || isNaN(numWeightValue)) {
        return NextResponse.json(
          { error: 'Weight/volume value is required for weight-based products' },
          { status: 400 }
        );
      }
      if (!weight_unit || (weight_unit !== 'kg' && weight_unit !== 'gram' && weight_unit !== 'liter' && weight_unit !== 'ml')) {
        return NextResponse.json(
          { error: 'Valid weight_unit is required (kg, gram, liter, or ml)' },
          { status: 400 }
        );
      }
      finalWeightValue = numWeightValue;
      finalWeightUnit = weight_unit;
      try {
        calculatedPrice = calculatePrice(baseUnitPrice, unitType, numWeightValue, weight_unit as UnitType);
      } catch (calcError: any) {
        console.error('Error calculating price:', calcError);
        return NextResponse.json(
          { error: 'Failed to calculate price', details: calcError.message },
          { status: 500 }
        );
      }
    }

    // Check if item already exists in cart
    const existing = await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .input('productId', sql.Int, productId)
      .query('SELECT * FROM Cart WHERE sessionId = @sessionId AND productId = @productId');

    if (existing.recordset.length > 0) {
      // Update existing item
      await pool
        .request()
        .input('sessionId', sql.NVarChar, sessionId)
        .input('productId', sql.Int, productId)
        .input('quantity', sql.Int, finalQuantity)
        .input('weight_value', sql.Decimal(10, 3), finalWeightValue)
        .input('weight_unit', sql.NVarChar, finalWeightUnit)
        .input('calculated_price', sql.Decimal(10, 2), calculatedPrice)
        .query(`
          UPDATE Cart 
          SET quantity = @quantity,
              weight_value = @weight_value,
              weight_unit = @weight_unit,
              calculated_price = @calculated_price
          WHERE sessionId = @sessionId AND productId = @productId
        `);
    } else {
      // Insert new item
      await pool
        .request()
        .input('sessionId', sql.NVarChar, sessionId)
        .input('productId', sql.Int, productId)
        .input('quantity', sql.Int, finalQuantity)
        .input('weight_value', sql.Decimal(10, 3), finalWeightValue)
        .input('weight_unit', sql.NVarChar, finalWeightUnit)
        .input('calculated_price', sql.Decimal(10, 2), calculatedPrice)
        .query(`
          INSERT INTO Cart (sessionId, productId, quantity, weight_value, weight_unit, calculated_price)
          VALUES (@sessionId, @productId, @quantity, @weight_value, @weight_unit, @calculated_price)
        `);
    }

    return NextResponse.json({ 
      success: true, 
      total_price: calculatedPrice 
    }, { status: 200 });
  } catch (error: any) {
    console.error('Error adding to cart:', error);
    console.error('Error stack:', error.stack);
    console.error('Request body:', { productId, quantity, weight_value, weight_unit });
    return NextResponse.json(
      { error: 'Failed to add to cart', details: error.message || 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const sessionId = getSessionId();
    const body = await request.json();
    const { productId, quantity, weight_value, weight_unit } = body;

    if (!productId) {
      return NextResponse.json(
        { error: 'productId is required' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();
    
    // Get existing cart item and product info
    const cartItem = await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .input('productId', sql.Int, productId)
      .query('SELECT * FROM Cart WHERE sessionId = @sessionId AND productId = @productId');

    if (cartItem.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Cart item not found' },
        { status: 404 }
      );
    }

    const productResult = await pool
      .request()
      .input('productId', sql.Int, productId)
      .query('SELECT * FROM Products WHERE id = @productId');

    if (productResult.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    const product = productResult.recordset[0];
    const unitType = (product.unit_type || 'piece') as UnitType;
    const baseUnitPrice = product.base_unit_price ? parseFloat(product.base_unit_price) : parseFloat(product.price);

    // Determine if we should delete (quantity/weight is 0 or negative)
    const shouldDelete = (quantity !== undefined && quantity <= 0) || 
                         (weight_value !== undefined && weight_value <= 0);

    if (shouldDelete) {
      await pool
        .request()
        .input('sessionId', sql.NVarChar, sessionId)
        .input('productId', sql.Int, productId)
        .query('DELETE FROM Cart WHERE sessionId = @sessionId AND productId = @productId');
      
      return NextResponse.json({ success: true }, { status: 200 });
    }

    // Calculate new price
    let calculatedPrice: number;
    // Ensure finalQuantity is never null - use 0 for weight/volume products
    let finalQuantity: number = quantity !== undefined 
      ? (typeof quantity === 'string' ? parseFloat(quantity) : quantity) || 0
      : (cartItem.recordset[0].quantity || 0);
    let finalWeightValue: number | null = weight_value !== undefined 
      ? (typeof weight_value === 'string' ? parseFloat(weight_value) : weight_value)
      : (cartItem.recordset[0].weight_value ? parseFloat(cartItem.recordset[0].weight_value) : null);
    let finalWeightUnit: string | null = weight_unit || cartItem.recordset[0].weight_unit;

    if (unitType === 'piece') {
      if (!finalQuantity || finalQuantity <= 0) {
        return NextResponse.json(
          { error: 'Quantity must be greater than 0' },
          { status: 400 }
        );
      }
      
      // Kiểm tra trứng - base_unit_price là giá cho 10 quả (hoặc 20 quả cho trứng cút)
      const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                    (product.category && product.category.includes('Trứng')) ||
                    product.name.toLowerCase().includes('trứng');
      
      if (isEgg) {
        // Trứng cút: chia cho 20, các loại trứng khác: chia cho 10
        const eggsPerPack = product.name.toLowerCase().includes('cút') ? 20 : 10;
        const pricePerEgg = baseUnitPrice / eggsPerPack;
        calculatedPrice = pricePerEgg * finalQuantity;
      } else {
        calculatedPrice = calculatePrice(baseUnitPrice, unitType, undefined, undefined, finalQuantity);
      }
    } else {
      // For weight/volume products, quantity should be 0
      finalQuantity = 0;
      if (!finalWeightValue || finalWeightValue <= 0) {
        return NextResponse.json(
          { error: 'Weight/volume value must be greater than 0' },
          { status: 400 }
        );
      }
      if (!finalWeightUnit) {
        return NextResponse.json(
          { error: 'Weight unit is required' },
          { status: 400 }
        );
      }
      calculatedPrice = calculatePrice(baseUnitPrice, unitType, finalWeightValue, finalWeightUnit as UnitType);
    }

    // Update cart item
    await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .input('productId', sql.Int, productId)
      .input('quantity', sql.Int, finalQuantity)
      .input('weight_value', sql.Decimal(10, 3), finalWeightValue)
      .input('weight_unit', sql.NVarChar, finalWeightUnit)
      .input('calculated_price', sql.Decimal(10, 2), calculatedPrice)
      .query(`
        UPDATE Cart 
        SET quantity = @quantity,
            weight_value = @weight_value,
            weight_unit = @weight_unit,
            calculated_price = @calculated_price
        WHERE sessionId = @sessionId AND productId = @productId
      `);

    return NextResponse.json({ 
      success: true, 
      total_price: calculatedPrice 
    }, { status: 200 });
  } catch (error: any) {
    console.error('Error updating cart:', error);
    return NextResponse.json(
      { error: 'Failed to update cart', details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const sessionId = getSessionId();
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');

    if (!productId) {
      return NextResponse.json(
        { error: 'productId is required' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();
    
    await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .input('productId', sql.Int, parseInt(productId))
      .query('DELETE FROM Cart WHERE sessionId = @sessionId AND productId = @productId');

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Error deleting from cart:', error);
    return NextResponse.json(
      { error: 'Failed to delete from cart', details: error.message },
      { status: 500 }
    );
  }
}

