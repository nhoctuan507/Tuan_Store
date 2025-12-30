import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import { generateToken } from '@/lib/auth';
import sql from 'mssql';

/**
 * API route để xử lý Google OAuth callback
 * GET /api/auth/google/callback?code=...&state=...
 * 
 * Nhận authorization code từ Google, đổi lấy access token,
 * lấy thông tin user từ Google, và tạo/login user trong database
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    // Kiểm tra lỗi từ Google
    if (error) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Đăng nhập Google bị hủy')}`
      );
    }

    // Validate state (CSRF protection)
    const savedState = request.cookies.get('oauth_state')?.value;
    if (!state || !savedState || state !== savedState) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Xác thực không hợp lệ')}`
      );
    }

    if (!code) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Không nhận được mã xác thực từ Google')}`
      );
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/auth/google/callback`;

    if (!clientId || !clientSecret) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Google OAuth chưa được cấu hình')}`
      );
    }

    // Đổi authorization code lấy access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.json();
      console.error('Error exchanging code for token:', errorData);
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Không thể xác thực với Google')}`
      );
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // Lấy thông tin user từ Google
    const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userInfoResponse.ok) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Không thể lấy thông tin từ Google')}`
      );
    }

    const googleUser = await userInfoResponse.json();
    console.log('Google user info received:', { 
      id: googleUser.id, 
      email: googleUser.email, 
      name: googleUser.name 
    });

    const { id: googleId, email, name, picture } = googleUser;

    if (!email) {
      console.error('Google did not provide email');
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Google không cung cấp email')}`
      );
    }

    if (!googleId) {
      console.error('Google did not provide ID');
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Google không cung cấp ID')}`
      );
    }

    // Tìm hoặc tạo user trong database
    let pool;
    try {
      pool = await getDbConnection();
      console.log('Database connection established');
    } catch (dbError: any) {
      console.error('Database connection error:', dbError);
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Lỗi kết nối database')}`
      );
    }
    
    try {
      // Kiểm tra xem user đã tồn tại chưa (theo email hoặc google_id)
      let userResult = await pool
        .request()
        .input('email', sql.NVarChar, email)
        .query('SELECT id, email, name, role, google_id FROM Users WHERE email = @email');

      let user;
      
      if (userResult.recordset.length > 0) {
        // User đã tồn tại - cập nhật google_id nếu chưa có
        user = userResult.recordset[0];
        console.log('User found by email:', user.email);
        
        if (!user.google_id) {
          try {
            await pool
              .request()
              .input('userId', sql.Int, user.id)
              .input('googleId', sql.NVarChar, googleId)
              .query('UPDATE Users SET google_id = @googleId WHERE id = @userId');
            console.log('Updated google_id for existing user');
          } catch (updateError: any) {
            console.error('Error updating google_id:', updateError);
            // Continue anyway, không block login
          }
        }
      } else {
        // Tạo user mới với Google
        const userName = name || email.split('@')[0] || 'User';
        console.log('Creating new user with name:', userName);
        
        try {
          const insertResult = await pool
            .request()
            .input('email', sql.NVarChar, email)
            .input('name', sql.NVarChar, userName)
            .input('googleId', sql.NVarChar, googleId)
            .input('password', sql.NVarChar, '') // Không có password cho Google user
            .query(`
              INSERT INTO Users (email, password, name, role, google_id)
              OUTPUT INSERTED.id, INSERTED.email, INSERTED.name, INSERTED.role
              VALUES (@email, @password, @name, 'user', @googleId)
            `);
          
          user = insertResult.recordset[0];
          console.log('New user created:', user.email);
        } catch (insertError: any) {
          console.error('Error inserting new user:', insertError);
          console.error('Error details:', {
            message: insertError.message,
            code: insertError.code,
            number: insertError.number
          });
          
          // Kiểm tra xem có phải lỗi do thiếu cột google_id không
          if (insertError.message && insertError.message.includes('google_id')) {
            return NextResponse.redirect(
              `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent('Database chưa có cột google_id. Vui lòng chạy migration script.')}`
            );
          }
          
          throw insertError;
        }
      }

      // Tạo JWT token
      const token = generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
      });

      console.log('JWT token generated for user:', user.email);

      // Redirect về trang chủ hoặc admin với token trong cookie
      const redirectUrl = user.role === 'admin' ? '/admin' : '/';
      const response = NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}${redirectUrl}?google_login=success`
      );

      // Set token cookie
      response.cookies.set('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7, // 7 days
      });

      // Xóa oauth_state cookie
      response.cookies.delete('oauth_state');

      console.log('Google OAuth login successful for:', user.email);
      return response;
    } catch (dbError: any) {
      console.error('Database error in Google OAuth callback:', dbError);
      console.error('Error details:', {
        message: dbError.message,
        code: dbError.code,
        number: dbError.number,
        originalError: dbError.originalError
      });
      
      let errorMessage = 'Lỗi khi xử lý đăng nhập Google';
      if (dbError.message && dbError.message.includes('google_id')) {
        errorMessage = 'Database chưa có cột google_id. Vui lòng chạy migration script add-google-id-column.sql';
      } else if (dbError.message) {
        errorMessage = `Lỗi database: ${dbError.message}`;
      }
      
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent(errorMessage)}`
      );
    }
  } catch (error: any) {
    console.error('Error in Google OAuth callback:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      code: error.code
    });
    
    let errorMessage = 'Lỗi khi xử lý đăng nhập Google';
    if (error.message) {
      errorMessage = `Lỗi: ${error.message}`;
    }
    
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/login?error=${encodeURIComponent(errorMessage)}`
    );
  }
}

