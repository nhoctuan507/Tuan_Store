import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';
import { cookies } from 'next/headers';
import { Order } from '@/lib/types';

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

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = getSessionId();
    const orderId = parseInt(params.id);

    if (isNaN(orderId)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();

    // Get order
    const orderResult = await pool
      .request()
      .input('orderId', sql.Int, orderId)
      .input('sessionId', sql.NVarChar, sessionId)
      .query(`
        SELECT * FROM Orders
        WHERE id = @orderId AND sessionId = @sessionId
      `);

    if (orderResult.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
    }

    const orderRow = orderResult.recordset[0];

    // Get order items
    const itemsResult = await pool
      .request()
      .input('orderId', sql.Int, orderId)
      .query(`
        SELECT oi.*, p.name, p.image, p.price, p.unit_type, p.base_unit_price
        FROM OrderItems oi
        INNER JOIN Products p ON oi.productId = p.id
        WHERE oi.orderId = @orderId
      `);

    const order: Order = {
      id: orderRow.id,
      sessionId: orderRow.sessionId,
      totalAmount: parseFloat(orderRow.totalAmount),
      status: orderRow.status,
      shippingName: orderRow.shippingName,
      shippingPhone: orderRow.shippingPhone,
      shippingAddress: orderRow.shippingAddress,
      createdAt: orderRow.createdAt?.toISOString(),
      updatedAt: orderRow.updatedAt?.toISOString(),
      items: itemsResult.recordset.map((item: any) => ({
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

    return NextResponse.json({ order }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching order:', error);
    return NextResponse.json(
      { error: 'Failed to fetch order', details: error.message },
      { status: 500 }
    );
  }
}


