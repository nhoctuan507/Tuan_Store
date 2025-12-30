/**
 * Location Service - Xử lý reverse geocoding sử dụng Nominatim (OpenStreetMap)
 * Chuyển đổi tọa độ GPS (latitude, longitude) thành địa chỉ chi tiết
 */

export interface ReverseGeocodeResult {
  province?: string;        // Tỉnh/Thành phố
  district?: string;        // Quận/Huyện
  ward?: string;            // Phường/Xã
  street_address?: string;  // Số nhà, tên đường
  full_address?: string;     // Địa chỉ đầy đủ
}

/**
 * Reverse geocoding: Chuyển tọa độ GPS thành địa chỉ
 * Sử dụng Nominatim API (OpenStreetMap) - miễn phí, không cần API key
 * 
 * @param lat - Vĩ độ (latitude)
 * @param lng - Kinh độ (longitude)
 * @returns Địa chỉ chi tiết hoặc null nếu lỗi
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> {
  try {
    // Nominatim API endpoint
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=vi`;
    
    // Thêm User-Agent header (yêu cầu của Nominatim)
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'GroceryAI-App/1.0 (Contact: support@groceryai.com)',
      },
    });

    if (!response.ok) {
      console.error('Nominatim API error:', response.status, response.statusText);
      return null;
    }

    const data = await response.json();
    
    if (!data || !data.address) {
      console.error('Invalid response from Nominatim:', data);
      return null;
    }

    const address = data.address;
    
    // Parse địa chỉ theo cấu trúc của Việt Nam
    // Nominatim trả về các field khác nhau tùy theo khu vực
    // Cấu trúc: Province > District > Ward > Street
    
    // Province: Tỉnh/Thành phố
    let province = address.state || address.province || address.city || '';
    
    // District: Quận/Huyện (cấp 2)
    // Ward: Phường/Xã (cấp 3)
    // Lấy tất cả các field có thể
    const possibleDistrict = address.city_district || address.district || address.county || address.state_district || '';
    const possibleWard = address.suburb || address.neighbourhood || address.village || address.town || address.quarter || '';
    
    // Kiểm tra và phân loại đúng
    // Nếu field chứa "Phường" hoặc "Xã", đó là ward, không phải district
    let district = '';
    let ward = '';
    
    // Kiểm tra possibleDistrict có phải là ward không
    if (possibleDistrict && (possibleDistrict.includes('Phường') || possibleDistrict.includes('Xã') || possibleDistrict.includes('phường') || possibleDistrict.includes('xã'))) {
      // Nếu district bị nhầm với ward, chuyển sang ward
      ward = possibleDistrict;
      // Tìm district từ các field khác
      district = address.county || address.state_district || '';
    } else {
      district = possibleDistrict;
      ward = possibleWard;
    }
    
    // Nếu ward vẫn trống và có thể tìm thấy từ full address
    if (!ward && possibleWard) {
      ward = possibleWard;
    }
    
    const result: ReverseGeocodeResult = {
      province,
      district,
      ward,
      street_address: address.road || address.street || '',
      full_address: data.display_name || '',
    };

    // Nếu có house_number, thêm vào street_address
    if (address.house_number && result.street_address) {
      result.street_address = `${address.house_number} ${result.street_address}`;
    } else if (address.house_number) {
      result.street_address = address.house_number;
    }

    return result;
  } catch (error: any) {
    console.error('Error in reverseGeocode:', error);
    return null;
  }
}

/**
 * Kiểm tra xem geolocation có được hỗ trợ không
 * Lưu ý: Hàm này chỉ nên được gọi ở client-side
 */
export function isGeolocationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

