import { NextRequest, NextResponse } from 'next/server';
import { reverseGeocode } from '@/backend/lib/location-service';

/**
 * API endpoint: Reverse Geocoding
 * GET /api/location/reverse?lat=...&lng=...
 * 
 * Chuyển đổi tọa độ GPS thành địa chỉ chi tiết
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get('lat');
    const lng = searchParams.get('lng');

    // Validate input
    if (!lat || !lng) {
      return NextResponse.json(
        { error: 'Thiếu tham số lat hoặc lng' },
        { status: 400 }
      );
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    // Validate số
    if (isNaN(latitude) || isNaN(longitude)) {
      return NextResponse.json(
        { error: 'Tọa độ không hợp lệ' },
        { status: 400 }
      );
    }

    // Validate range
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return NextResponse.json(
        { error: 'Tọa độ nằm ngoài phạm vi hợp lệ' },
        { status: 400 }
      );
    }

    // Gọi reverse geocoding service
    const result = await reverseGeocode(latitude, longitude);

    if (!result) {
      return NextResponse.json(
        { error: 'Không thể lấy địa chỉ từ tọa độ này' },
        { status: 500 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error('Error in reverse geocoding API:', error);
    return NextResponse.json(
      { error: 'Lỗi khi xử lý yêu cầu', details: error.message },
      { status: 500 }
    );
  }
}

