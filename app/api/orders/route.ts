import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';
import { cookies } from 'next/headers';
import { Order, CheckoutRequest } from '@/lib/types';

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

export async function POST(request: NextRequest) {
  try {
    const sessionId = getSessionId();
    let body: CheckoutRequest;
    
    try {
      body = await request.json();
    } catch (parseError: any) {
      console.error('Error parsing request body:', parseError);
      return NextResponse.json(
        { error: 'Invalid request body', details: parseError.message },
        { status: 400 }
      );
    }

    const { 
      shippingName, 
      shippingPhone, 
      shippingAddress,
      province,
      district,
      ward,
      streetAddress,
      latitude,
      longitude,
    } = body;

    console.log('Received checkout request:', { 
      shippingName, 
      shippingPhone, 
      shippingAddress,
      province,
      district,
      ward,
      streetAddress,
      latitude,
      longitude,
    });

    // Validate required fields - trim và kiểm tra empty string
    const trimmedName = shippingName?.trim() || '';
    const trimmedPhone = shippingPhone?.trim() || '';
    const trimmedAddress = shippingAddress?.trim() || '';

    if (!trimmedName || !trimmedPhone || !trimmedAddress) {
      console.error('Validation failed:', { 
        name: trimmedName, 
        phone: trimmedPhone, 
        address: trimmedAddress 
      });
      return NextResponse.json(
        { error: 'Vui lòng điền đầy đủ thông tin giao hàng' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();

    // Get cart items
    const cartResult = await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .query(`
        SELECT c.*, p.name, p.image, p.price, p.unit_type, p.base_unit_price
        FROM Cart c
        INNER JOIN Products p ON c.productId = p.id
        WHERE c.sessionId = @sessionId
      `);

    if (cartResult.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Giỏ hàng trống' },
        { status: 400 }
      );
    }

    // Calculate total amount
    const totalAmount = cartResult.recordset.reduce((sum: number, item: any) => {
      return sum + (parseFloat(item.calculated_price) || parseFloat(item.price) * (item.quantity || 1));
    }, 0);

    // Create order với đầy đủ thông tin địa chỉ
    const sqlRequest = pool.request()
      .input('sessionId', sql.NVarChar, sessionId)
      .input('totalAmount', sql.Decimal(10, 2), totalAmount)
      .input('shippingName', sql.NVarChar, trimmedName)
      .input('shippingPhone', sql.NVarChar, trimmedPhone)
      .input('shippingAddress', sql.NVarChar, trimmedAddress);

    // Thêm các trường tùy chọn nếu có
    if (province) {
      sqlRequest.input('province', sql.NVarChar, province.trim());
    }
    if (district) {
      sqlRequest.input('district', sql.NVarChar, district.trim());
    }
    if (ward) {
      sqlRequest.input('ward', sql.NVarChar, ward.trim());
    }
    if (streetAddress) {
      sqlRequest.input('streetAddress', sql.NVarChar, streetAddress.trim());
    }
    if (latitude !== undefined && latitude !== null) {
      sqlRequest.input('latitude', sql.Float, latitude);
    }
    if (longitude !== undefined && longitude !== null) {
      sqlRequest.input('longitude', sql.Float, longitude);
    }

    // Build query động dựa trên các trường có giá trị
    const fields = ['sessionId', 'totalAmount', 'status', 'shippingName', 'shippingPhone', 'shippingAddress'];
    const values = ['@sessionId', '@totalAmount', "'pending'", '@shippingName', '@shippingPhone', '@shippingAddress'];
    const outputFields = ['id', 'sessionId', 'totalAmount', 'status', 'shippingName', 'shippingPhone', 'shippingAddress', 'createdAt'];

    if (province) {
      fields.push('province');
      values.push('@province');
    }
    if (district) {
      fields.push('district');
      values.push('@district');
    }
    if (ward) {
      fields.push('ward');
      values.push('@ward');
    }
    if (streetAddress) {
      fields.push('streetAddress');
      values.push('@streetAddress');
    }
    if (latitude !== undefined && latitude !== null) {
      fields.push('latitude');
      values.push('@latitude');
    }
    if (longitude !== undefined && longitude !== null) {
      fields.push('longitude');
      values.push('@longitude');
    }

    const query = `
      INSERT INTO Orders (${fields.join(', ')})
      OUTPUT INSERTED.${outputFields.join(', INSERTED.')}
      VALUES (${values.join(', ')})
    `;

    const orderResult = await sqlRequest.query(query);

    const order = orderResult.recordset[0];
    const orderId = order.id;

    // Create order items from cart items
    for (const cartItem of cartResult.recordset) {
      await pool
        .request()
        .input('orderId', sql.Int, orderId)
        .input('productId', sql.Int, cartItem.productId)
        .input('quantity', sql.Int, cartItem.quantity || 0)
        .input('weight_value', sql.Decimal(10, 3), cartItem.weight_value)
        .input('weight_unit', sql.NVarChar, cartItem.weight_unit)
        .input('price', sql.Decimal(10, 2), cartItem.calculated_price || cartItem.price * (cartItem.quantity || 1))
        .query(`
          INSERT INTO OrderItems (orderId, productId, quantity, weight_value, weight_unit, price)
          VALUES (@orderId, @productId, @quantity, @weight_value, @weight_unit, @price)
        `);
    }

    // Clear cart after successful order
    await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .query('DELETE FROM Cart WHERE sessionId = @sessionId');

    // Get order with items
    const orderItemsResult = await pool
      .request()
      .input('orderId', sql.Int, orderId)
      .query(`
        SELECT oi.*, p.name, p.image, p.price, p.unit_type, p.base_unit_price
        FROM OrderItems oi
        INNER JOIN Products p ON oi.productId = p.id
        WHERE oi.orderId = @orderId
      `);

    const orderResponse: Order = {
      id: order.id,
      sessionId: order.sessionId,
      totalAmount: parseFloat(order.totalAmount),
      status: order.status,
      shippingName: order.shippingName,
      shippingPhone: order.shippingPhone,
      shippingAddress: order.shippingAddress,
      createdAt: order.createdAt?.toISOString(),
      items: orderItemsResult.recordset.map((item: any) => ({
        id: item.id,
        productId: item.productId,
        quantity: item.quantity || undefined,
        weight_value: item.weight_value ? parseFloat(item.weight_value) : undefined,
        weight_unit: item.weight_unit as any,
        price: parseFloat(item.price),
        product: {
          id: item.productId,
          name: item.name,
          image: item.image || '/placeholder-product.jpg',
          price: parseFloat(item.price),
          tags: [],
          unit_type: (item.unit_type || 'piece') as any,
          base_unit_price: item.base_unit_price ? parseFloat(item.base_unit_price) : parseFloat(item.price),
        },
      })),
    };

    return NextResponse.json({ order: orderResponse }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating order:', error);
    console.error('Error stack:', error.stack);
    return NextResponse.json(
      { error: 'Failed to create order', details: error.message || 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = getSessionId();
    const pool = await getDbConnection();

    const result = await pool
      .request()
      .input('sessionId', sql.NVarChar, sessionId)
      .query(`
        SELECT o.*, 
               (SELECT COUNT(*) FROM OrderItems WHERE orderId = o.id) as itemCount
        FROM Orders o
        WHERE o.sessionId = @sessionId
        ORDER BY o.createdAt DESC
      `);

    const orders = result.recordset.map((row: any) => ({
      id: row.id,
      sessionId: row.sessionId,
      totalAmount: parseFloat(row.totalAmount),
      status: row.status,
      shippingName: row.shippingName,
      shippingPhone: row.shippingPhone,
      shippingAddress: row.shippingAddress,
      createdAt: row.createdAt?.toISOString(),
      updatedAt: row.updatedAt?.toISOString(),
      itemCount: row.itemCount,
    }));

    return NextResponse.json({ orders }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders', details: error.message },
      { status: 500 }
    );
  }
}

