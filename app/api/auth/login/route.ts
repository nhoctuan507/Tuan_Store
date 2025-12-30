import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { comparePassword, generateToken } from '@/lib/auth';
import { LoginRequest } from '@/lib/types';
import sql from 'mssql';

export async function POST(request: NextRequest) {
  try {
    const body: LoginRequest = await request.json();
    const { email, password } = body;

    // Validation
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email và password là bắt buộc' },
        { status: 400 }
      );
    }

    const pool = await getDbConnection();

    // Find user
    const result = await pool
      .request()
      .input('email', sql.NVarChar, email)
      .query('SELECT id, email, password, name, role FROM Users WHERE email = @email');

    if (result.recordset.length === 0) {
      return NextResponse.json(
        { error: 'Email hoặc mật khẩu không đúng' },
        { status: 401 }
      );
    }

    const user = result.recordset[0];

    // Verify password
    const isValid = await comparePassword(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Email hoặc mật khẩu không đúng' },
        { status: 401 }
      );
    }

    // Generate token
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
        token,
      },
      { status: 200 }
    );

    // Set cookie
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error: any) {
    console.error('Error logging in:', error);
    return NextResponse.json(
      { error: 'Lỗi khi đăng nhập', details: error.message },
      { status: 500 }
    );
  }
}







