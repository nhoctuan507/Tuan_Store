'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CartItem } from '@/lib/types';
import AIChatbox from '@/components/AIChatbox';
import UserMenu from '@/components/UserMenu';
import Toast, { ToastType } from '@/components/Toast';
import ConfirmModal from '@/components/ConfirmModal';

export default function CartPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<number | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [shippingInfo, setShippingInfo] = useState({
    name: '',
    phone: '',
    address: '',
    province: '',
    district: '',
    ward: '',
    streetAddress: '',
    latitude: undefined as number | undefined,
    longitude: undefined as number | undefined,
  });
  const [gettingLocation, setGettingLocation] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: ToastType; isVisible: boolean }>({
    message: '',
    type: 'info',
    isVisible: false,
  });
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    productId: number | null;
    productName: string;
  }>({
    isOpen: false,
    productId: null,
    productName: '',
  });

  useEffect(() => {
    loadCart();
  }, []);

  const loadCart = async () => {
    try {
      const response = await fetch('/api/cart');
      const data = await response.json();
      setCartItems(data.items || []);
    } catch (error) {
      console.error('Error loading cart:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateQuantity = async (productId: number, quantity: number) => {
    if (quantity <= 0) {
      handleDeleteClick(productId);
      return;
    }

    setUpdating(productId);
    try {
      const response = await fetch('/api/cart', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity }),
      });

      if (response.ok) {
        await loadCart();
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Lỗi khi cập nhật giỏ hàng');
      }
    } catch (error) {
      console.error('Error updating cart:', error);
      alert('Lỗi khi cập nhật giỏ hàng');
    } finally {
      setUpdating(null);
    }
  };

  const handleDeleteClick = (productId: number) => {
    const item = cartItems.find((item) => item.productId === productId);
    setDeleteConfirm({
      isOpen: true,
      productId,
      productName: item?.product?.name || 'sản phẩm này',
    });
  };

  const removeItem = async () => {
    if (!deleteConfirm.productId) return;

    try {
      const response = await fetch(`/api/cart?productId=${deleteConfirm.productId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await loadCart();
        setDeleteConfirm({ isOpen: false, productId: null, productName: '' });
        showToast('Đã xóa sản phẩm khỏi giỏ hàng', 'success');
      } else {
        showToast('Lỗi khi xóa sản phẩm', 'error');
      }
    } catch (error) {
      console.error('Error removing item:', error);
      showToast('Lỗi khi xóa sản phẩm', 'error');
    }
  };

  const total = cartItems.reduce(
    (sum, item) => sum + (item.calculated_price || (item.product?.price || 0) * (item.quantity || 1)),
    0
  );

  // Hàm lấy vị trí hiện tại
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt của bạn không hỗ trợ định vị', 'error');
      return;
    }

    setGettingLocation(true);
    showToast('Đang xác định vị trí...', 'info');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          
          // Gọi API reverse geocoding
          const response = await fetch(
            `/api/location/reverse?lat=${latitude}&lng=${longitude}`
          );

          if (!response.ok) {
            throw new Error('Không thể lấy địa chỉ từ tọa độ');
          }

          const data = await response.json();

          // Tự động điền vào form
          setShippingInfo((prev) => ({
            ...prev,
            province: data.province || '',
            district: data.district || '',
            ward: data.ward || '',
            streetAddress: data.street_address || '',
            latitude: latitude,
            longitude: longitude,
            // Tạo địa chỉ đầy đủ từ các thành phần
            address: [
              data.street_address,
              data.ward,
              data.district,
              data.province,
            ]
              .filter(Boolean)
              .join(', '),
          }));

          showToast('Đã lấy vị trí thành công!', 'success');
        } catch (error: any) {
          console.error('Error getting location:', error);
          showToast(
            error.message || 'Không thể lấy địa chỉ. Vui lòng nhập thủ công.',
            'error'
          );
        } finally {
          setGettingLocation(false);
        }
      },
      (error) => {
        setGettingLocation(false);
        let errorMessage = 'Không thể lấy vị trí. Vui lòng nhập thủ công.';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Bạn đã từ chối quyền định vị. Vui lòng bật lại trong cài đặt trình duyệt.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Không thể xác định vị trí. Vui lòng kiểm tra kết nối GPS.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Hết thời gian chờ. Vui lòng thử lại.';
            break;
        }
        
        showToast(errorMessage, 'error');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // Hàm hiển thị toast
  const showToast = (message: string, type: ToastType = 'info') => {
    setToast({ message, type, isVisible: true });
  };

  const hideToast = () => {
    setToast((prev) => ({ ...prev, isVisible: false }));
  };

  const handleCheckout = async () => {
    // Trim và kiểm tra empty string
    const trimmedName = shippingInfo.name?.trim() || '';
    const trimmedPhone = shippingInfo.phone?.trim() || '';
    const trimmedAddress = shippingInfo.address?.trim() || '';

    if (!trimmedName || !trimmedPhone || !trimmedAddress) {
      showToast('Vui lòng điền đầy đủ thông tin giao hàng', 'error');
      return;
    }

    setCheckoutLoading(true);
    try {
      // Map đúng tên field để khớp với backend
      const requestBody = {
        shippingName: trimmedName,
        shippingPhone: trimmedPhone,
        shippingAddress: trimmedAddress,
        province: shippingInfo.province || undefined,
        district: shippingInfo.district || undefined,
        ward: shippingInfo.ward || undefined,
        streetAddress: shippingInfo.streetAddress || undefined,
        latitude: shippingInfo.latitude,
        longitude: shippingInfo.longitude,
      };

      console.log('Sending checkout request:', requestBody);

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const contentType = response.headers.get('content-type');
      let responseData: any = {};
      
      if (contentType && contentType.includes('application/json')) {
        try {
          const text = await response.text();
          if (text) {
            responseData = JSON.parse(text);
          }
        } catch (parseError) {
          console.error('Error parsing JSON:', parseError);
          responseData = { error: 'Invalid response from server' };
        }
      }

      if (response.ok && responseData.order) {
        showToast('Đặt hàng thành công!', 'success');
        // Redirect to order confirmation page
        setTimeout(() => {
          router.push(`/order/${responseData.order.id}`);
        }, 1000);
      } else {
        const errorMessage = responseData.error || responseData.details || `Server error (${response.status})`;
        showToast(`Lỗi: ${errorMessage}`, 'error');
      }
    } catch (error: any) {
      console.error('Error during checkout:', error);
      showToast(`Có lỗi xảy ra khi thanh toán: ${error.message || 'Lỗi không xác định'}`, 'error');
    } finally {
      setCheckoutLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
          <p className="mt-2 text-gray-600">Đang tải...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <Link href="/" className="text-2xl font-bold text-green-600">
              🛒 Tuấn Store
            </Link>
            <div className="flex items-center gap-4">
              <Link
                href="/"
                className="px-4 py-2 text-gray-600 hover:text-gray-900"
              >
                Tiếp tục mua sắm
              </Link>
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Giỏ hàng</h1>

        {cartItems.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <p className="text-gray-600 mb-4">Giỏ hàng của bạn đang trống</p>
            <Link
              href="/"
              className="inline-block bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition"
            >
              Mua sắm ngay
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              {cartItems.map((item) => (
                <div
                  key={item.productId}
                  className="bg-white rounded-lg shadow p-4 flex gap-4"
                >
                  <img
                    src={item.product?.image || '/placeholder-product.jpg'}
                    alt={item.product?.name}
                    className="w-24 h-24 object-cover rounded"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://via.placeholder.com/100?text=No+Image';
                    }}
                  />
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-gray-900 mb-1">
                      {item.product?.name}
                    </h3>
                    <div className="mb-2">
                      {item.product?.unit_type === 'piece' ? (
                        <p className="text-green-600 font-bold">
                          {item.product?.price.toLocaleString('vi-VN')} ₫ / cái
                        </p>
                      ) : item.product?.unit_type === 'kg' || item.product?.unit_type === 'gram' ? (
                        <p className="text-sm text-gray-600">
                          {item.product?.base_unit_price?.toLocaleString('vi-VN') || item.product?.price.toLocaleString('vi-VN')} ₫ / 1 kg
                        </p>
                      ) : (
                        <p className="text-sm text-gray-600">
                          {item.product?.base_unit_price?.toLocaleString('vi-VN') || item.product?.price.toLocaleString('vi-VN')} ₫ / 1 lít
                    </p>
                      )}
                      {item.weight_value && item.weight_unit && (
                        <p className="text-sm text-gray-500 mt-1">
                          {item.weight_value} {item.weight_unit}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      {item.product?.unit_type === 'piece' ? (
                      <div className="flex items-center border rounded-lg">
                        <button
                          onClick={() =>
                              updateQuantity(item.productId, (item.quantity || 1) - 1)
                          }
                          disabled={updating === item.productId}
                          className="px-2 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                        >
                          −
                        </button>
                        <span className="px-3 py-1 min-w-[3rem] text-center">
                            {item.quantity || 1}
                        </span>
                        <button
                          onClick={() =>
                              updateQuantity(item.productId, (item.quantity || 1) + 1)
                          }
                          disabled={updating === item.productId}
                          className="px-2 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                      ) : (
                        <Link
                          href={`/product/${item.productId}`}
                          className="text-sm text-blue-600 hover:underline"
                        >
                          Sửa trọng lượng
                        </Link>
                      )}
                      <button
                        onClick={() => handleDeleteClick(item.productId)}
                        className="text-red-600 hover:text-red-700 text-sm"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-lg text-gray-900">
                      {(item.calculated_price || (item.product?.price || 0) * (item.quantity || 1)).toLocaleString('vi-VN')}{' '}
                      ₫
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="md:col-span-1">
              <div className="bg-white rounded-lg shadow p-6 sticky top-24">
                <h2 className="text-xl font-bold text-gray-900 mb-4">
                  Tổng cộng
                </h2>
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-gray-600">
                    <span>Tạm tính:</span>
                    <span>{total.toLocaleString('vi-VN')} ₫</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Phí vận chuyển:</span>
                    <span>Miễn phí</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between font-bold text-lg">
                    <span>Tổng:</span>
                    <span className="text-green-600">
                      {total.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setShowCheckout(true)}
                  className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={checkoutLoading}
                >
                  {checkoutLoading ? 'Đang xử lý...' : 'Thanh toán'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Checkout Modal */}
      {showCheckout && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-gray-900">Thông tin giao hàng</h2>
                <button
                  onClick={() => setShowCheckout(false)}
                  className="text-gray-900 hover:text-gray-700 text-2xl"
                >
                  ×
                </button>
              </div>
              
              <div className="space-y-4">
                {/* Nút lấy vị trí hiện tại */}
                <div>
                  <p className="text-sm text-gray-600 mb-2">
                    Thông tin vị trí giúp giao hàng đúng giờ và tính phí giao chính xác hơn.
                  </p>
                  <button
                    type="button"
                    onClick={handleGetCurrentLocation}
                    disabled={gettingLocation}
                    className="w-full px-4 py-2 border-2 border-green-500 text-green-600 rounded-lg hover:bg-green-50 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {gettingLocation ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
                        <span>Đang xác định vị trí...</span>
                      </>
                    ) : (
                      <>
                        <span>📍</span>
                        <span>Lấy vị trí hiện tại</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Tỉnh/Thành phố */}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-1">
                    Tỉnh/Thành phố
                  </label>
                  <input
                    type="text"
                    value={shippingInfo.province}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, province: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                    placeholder="TP. Hồ Chí Minh"
                  />
                </div>

                {/* Quận/Huyện */}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-1">
                    Quận/Huyện
                  </label>
                  <input
                    type="text"
                    value={shippingInfo.district}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, district: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                    placeholder="Quận 1"
                  />
                </div>

                {/* Phường/Xã */}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-1">
                    Phường/Xã
                  </label>
                  <input
                    type="text"
                    value={shippingInfo.ward}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, ward: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                    placeholder="Phường Bến Nghé"
                  />
                </div>

                {/* Số nhà, tên đường */}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-1">
                    Số nhà, tên đường
                  </label>
                  <input
                    type="text"
                    value={shippingInfo.streetAddress}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, streetAddress: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                    placeholder="Ví dụ: 123 Nguyễn Tất Thành"
                  />
                </div>

                {/* Người nhận và Số điện thoại - cùng một hàng */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-900 mb-1">
                      Người nhận *
                    </label>
                    <input
                      type="text"
                      value={shippingInfo.name}
                      onChange={(e) => setShippingInfo({ ...shippingInfo, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                      placeholder="Anh Pham Thanh Tuan"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-900 mb-1">
                      Số điện thoại *
                    </label>
                    <input
                      type="tel"
                      value={shippingInfo.phone}
                      onChange={(e) => setShippingInfo({ ...shippingInfo, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                      placeholder="0338580897"
                    />
                  </div>
                </div>
                
                {/* Địa chỉ đầy đủ (tự động tạo hoặc nhập thủ công) */}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-1">
                    Địa chỉ giao hàng đầy đủ *
                  </label>
                  <textarea
                    value={shippingInfo.address}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder:text-gray-400"
                    placeholder="Nhập địa chỉ giao hàng đầy đủ"
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setShowCheckout(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
                  disabled={checkoutLoading}
                >
                  Hủy
                </button>
                <button
                  onClick={handleCheckout}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={checkoutLoading}
                >
                  {checkoutLoading ? 'Đang xử lý...' : 'Xác nhận đặt hàng'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AIChatbox cartItems={cartItems} />
      
      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Xóa sản phẩm"
        message={`Bạn có chắc muốn xóa "${deleteConfirm.productName}" khỏi giỏ hàng?`}
        confirmText="Xóa"
        cancelText="Hủy"
        confirmButtonColor="red"
        onConfirm={removeItem}
        onCancel={() => setDeleteConfirm({ isOpen: false, productId: null, productName: '' })}
      />
      
      {/* Toast Notification */}
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
}

