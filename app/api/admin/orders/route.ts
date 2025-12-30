import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import sql from 'mssql';

// GET - List all orders (admin view)
export async function GET(request: NextRequest) {
  try {
    requireAdmin(request);

    const pool = await getDbConnection();

    const result = await pool
      .request()
      .query(`
        SELECT 
          o.*,
          (SELECT COUNT(*) FROM OrderItems WHERE orderId = o.id) AS itemCount
        FROM Orders o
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
      province: row.province,
      district: row.district,
      ward: row.ward,
      streetAddress: row.streetAddress,
      createdAt: row.createdAt?.toISOString(),
      updatedAt: row.updatedAt?.toISOString(),
      itemCount: row.itemCount,
    }));

    return NextResponse.json({ orders }, { status: 200 });
  } catch (error: any) {
    if (error.message === 'Unauthorized' || error.message.includes('Forbidden')) {
      return NextResponse.json(
        { error: error.message },
        { status: error.message.includes('Forbidden') ? 403 : 401 }
      );
    }

    console.error('Error fetching admin orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders', details: error.message },
      { status: 500 }
    );
  }
}


