import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import sql from 'mssql';

export async function GET(request: NextRequest) {
  try {
    const userPayload = getUserFromRequest(request);
    
    if (!userPayload) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const pool = await getDbConnection();
    const result = await pool
      .request()
      .input('id', sql.Int, userPayload.userId)
      .query('SELECT id, email, name, role, createdAt, updatedAt FROM Users WHERE id = @id');

    if (result.recordset.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const user = result.recordset[0];
    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error fetching user:', error);
    return NextResponse.json(
      { error: 'Lỗi khi lấy thông tin user', details: error.message },
      { status: 500 }
    );
  }
}







