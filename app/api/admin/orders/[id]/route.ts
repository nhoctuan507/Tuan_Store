import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import sql from 'mssql';

// PATCH - Update order status (admin)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    requireAdmin(request);

    const orderId = parseInt(params.id, 10);
    if (isNaN(orderId)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { status } = body as { status?: string };

    if (!status) {
      return NextResponse.json(
        { error: 'Missing status' },
        { status: 400 }
      );
    }

    const allowedStatuses = ['pending', 'processing', 'completed', 'cancelled'];
    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: 'Invalid status value' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();

    const result = await pool
      .request()
      .input('orderId', sql.Int, orderId)
      .input('status', sql.NVarChar, status)
      .query(`
        UPDATE Orders
        SET status = @status, updatedAt = GETDATE()
        WHERE id = @orderId;

        SELECT *, 
          (SELECT COUNT(*) FROM OrderItems WHERE orderId = id) AS itemCount
        FROM Orders
        WHERE id = @orderId;
      `);

    if (result.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
    }

    const row = result.recordset[0];

    const order = {
      id: row.id,
      sessionId: row.sessionId,
      totalAmount: parseFloat(row.totalAmount),
      status: row.status,
      shippingName: row.shippingName,
      shippingPhone: row.shippingPhone,
      shippingAddress: row.shippingAddress,
      province: row.province,
      district: row.district,
      ward: row.ward,
      streetAddress: row.streetAddress,
      createdAt: row.createdAt?.toISOString(),
      updatedAt: row.updatedAt?.toISOString(),
      itemCount: row.itemCount,
    };

    return NextResponse.json({ order }, { status: 200 });
  } catch (error: any) {
    if (error.message === 'Unauthorized' || error.message.includes('Forbidden')) {
      return NextResponse.json(
        { error: error.message },
        { status: error.message.includes('Forbidden') ? 403 : 401 }
      );
    }

    console.error('Error updating order status:', error);
    return NextResponse.json(
      { error: 'Failed to update order', details: error.message },
      { status: 500 }
    );
  }
}


