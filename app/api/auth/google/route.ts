import { NextRequest, NextResponse } from 'next/server';

/**
 * API route để khởi tạo Google OAuth flow
 * GET /api/auth/google
 * 
 * Redirect user đến Google OAuth consent screen
 */
export async function GET(request: NextRequest) {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/auth/google/callback`;
    
    if (!clientId) {
      return NextResponse.json(
        { error: 'Google OAuth chưa được cấu hình. Vui lòng thêm GOOGLE_CLIENT_ID vào .env' },
        { status: 500 }
      );
    }

    // Tạo state để bảo mật (CSRF protection)
    const state = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    
    // Lưu state vào cookie để verify sau
    const response = NextResponse.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(clientId)}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=${encodeURIComponent('openid email profile')}&` +
      `state=${state}&` +
      `access_type=offline&` +
      `prompt=consent`
    );

    // Lưu state vào cookie (7 ngày)
    response.cookies.set('oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: any) {
    console.error('Error initiating Google OAuth:', error);
    return NextResponse.json(
      { error: 'Lỗi khi khởi tạo đăng nhập Google', details: error.message },
      { status: 500 }
    );
  }
}

