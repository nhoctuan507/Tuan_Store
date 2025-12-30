'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import useSWR from 'swr';
import { Product } from '@/lib/types';
import AIChatbox from '@/components/AIChatbox';
import Toast, { ToastType } from '@/components/Toast';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function ProductPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  const { data, error, isLoading } = useSWR('/api/products', fetcher);
  const { data: relatedData } = useSWR(
    productId ? `/api/products/related/${productId}` : null,
    fetcher
  );
  const [quantity, setQuantity] = useState(1);
  const [weightValue, setWeightValue] = useState<number | null>(1);
  const [weightValueInput, setWeightValueInput] = useState<string>('1');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'gram' | 'liter' | 'ml'>('kg');
  const [calculatedPrice, setCalculatedPrice] = useState<number | null>(null);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: ToastType; isVisible: boolean }>({
    message: '',
    type: 'success',
    isVisible: false,
  });

  useEffect(() => {
    fetch('/api/cart')
      .then((res) => res.json())
      .then((data) => setCartItems(data.items || []))
      .catch((err) => console.error('Error loading cart:', err));
  }, []);

  const products: Product[] = data?.products || [];
  const product = products.find((p) => p.id === parseInt(productId));
  const relatedProducts: Product[] = relatedData?.products || [];

  // Calculate price in real-time
  useEffect(() => {
    if (!product) {
      setWeightUnit('kg');
      setWeightValue(1);
      setWeightValueInput('1');
      return;
    }

    const unitType = product.unit_type || 'piece';
    const baseUnitPrice = product.base_unit_price || product.price;

    // Reset weight unit and value based on product type when product.id changes
    // Chỉ reset khi product.id thay đổi, không reset khi đang nhập
    if (unitType === 'kg' || unitType === 'gram') {
      if (weightUnit !== 'kg' && weightUnit !== 'gram') {
        setWeightUnit('kg');
      }
      // Chỉ reset nếu weightValue null hoặc <= 0 (cho phép bỏ trống)
      // Không tự động set về 1 nếu đang để trống
    } else if (unitType === 'liter' || unitType === 'ml') {
      if (weightUnit !== 'liter' && weightUnit !== 'ml') {
        setWeightUnit('liter');
      }
      // Chỉ reset nếu weightValue null hoặc <= 0 (cho phép bỏ trống)
      // Không tự động set về 1 nếu đang để trống
    }

    if (unitType === 'piece') {
      // Kiểm tra trứng - base_unit_price là giá cho 10 quả (hoặc 20 quả cho trứng cút)
      const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                    (product.category && product.category.includes('Trứng')) ||
                    product.name.toLowerCase().includes('trứng');
      
      if (isEgg) {
        // Trứng cút: chia cho 20, các loại trứng khác: chia cho 10
        const eggsPerPack = product.name.toLowerCase().includes('cút') ? 20 : 10;
        const pricePerEgg = baseUnitPrice / eggsPerPack;
        setCalculatedPrice(pricePerEgg * quantity);
      } else {
        setCalculatedPrice(baseUnitPrice * quantity);
      }
    } else if (unitType === 'kg' || unitType === 'gram') {
      // Xử lý khi weightValue rỗng hoặc không hợp lệ
      const numericWeight = weightValue ?? 0;
      if (numericWeight <= 0 || Number.isNaN(numericWeight)) {
        setCalculatedPrice(0);
        return;
      }
      let weightInKg = weightUnit === 'gram' ? numericWeight / 1000 : numericWeight;
      setCalculatedPrice(baseUnitPrice * weightInKg);
    } else if (unitType === 'liter' || unitType === 'ml') {
      // Xử lý khi weightValue rỗng hoặc không hợp lệ
      const numericWeight = weightValue ?? 0;
      if (numericWeight <= 0 || Number.isNaN(numericWeight)) {
        setCalculatedPrice(0);
        return;
      }
      let volumeInLiter = weightUnit === 'ml' ? numericWeight / 1000 : numericWeight;
      setCalculatedPrice(baseUnitPrice * volumeInLiter);
    } else {
      setCalculatedPrice(baseUnitPrice);
    }
  }, [product?.id, product?.unit_type, quantity, weightValue, weightUnit]);

  const handleAddToCart = async () => {
    if (!product) {
      console.error('No product available');
      return;
    }

    // Kiểm tra trọng lượng/thể tích nếu không phải sản phẩm theo số lượng
    const unitType = product.unit_type || 'piece';
    if (unitType !== 'piece' && (!weightValue || weightValue <= 0)) {
      setToast({ message: 'Vui lòng nhập trọng lượng để thêm vào giỏ hàng', type: 'warning', isVisible: true });
      return;
    }

    setAdding(true);
    try {
      const requestBody: any = {
        productId: product.id,
      };

      if (unitType === 'piece') {
        requestBody.quantity = quantity;
        console.log('Adding piece product:', { productId: product.id, quantity });
      } else {
        // Đã validate ở trên, nên chắc chắn weightValue hợp lệ
        requestBody.weight_value = weightValue;
        // For volume products, use the correct unit
        if (unitType === 'liter' || unitType === 'ml') {
          requestBody.weight_unit = weightUnit === 'liter' ? 'liter' : 'ml';
        } else {
          requestBody.weight_unit = weightUnit === 'kg' ? 'kg' : 'gram';
        }
        console.log('Adding weight/volume product:', { 
          productId: product.id, 
          weight_value: weightValue, 
          weight_unit: requestBody.weight_unit 
        });
      }

      const response = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      // Kiểm tra response có body không trước khi parse JSON
      let responseData: any = {};
      const contentType = response.headers.get('content-type');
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

      if (response.ok) {
        // Reload cart
        try {
          const cartResponse = await fetch('/api/cart');
          if (cartResponse.ok) {
            const cartData = await cartResponse.json();
            setCartItems(cartData.items || []);

            // Trigger recipe suggestions
            const ingredients = cartData.items?.map(
              (item: any) => item.product?.name
            ) || [];
            if (ingredients.length > 0) {
              // This will be handled by AIChatbox component
            }
          }
        } catch (cartError) {
          console.error('Error reloading cart:', cartError);
        }

        setToast({ message: 'Đã thêm vào giỏ hàng thành công!', type: 'success', isVisible: true });
      } else {
        console.error('Error response status:', response.status);
        console.error('Error response:', responseData);
        const errorMessage = responseData.error || responseData.details || `Server error (${response.status})`;
        setToast({ message: `Lỗi: ${errorMessage}`, type: 'error', isVisible: true });
      }
    } catch (error: any) {
      console.error('Error adding to cart:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      setToast({ message: `Có lỗi xảy ra khi thêm vào giỏ hàng: ${error.message || 'Lỗi không xác định'}`, type: 'error', isVisible: true });
    } finally {
      setAdding(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
          <p className="mt-2 text-gray-600">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">Không tìm thấy sản phẩm</p>
          <Link
            href="/"
            className="text-green-600 hover:underline"
          >
            Quay về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm sticky top-0 z-40 border-t-4 border-[#0EA5E9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <Link href="/" className="text-2xl font-bold text-green-600">
              🛒 Tuấn Store
            </Link>
            <Link
              href="/cart"
              className="relative px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              Giỏ hàng
              {cartItems.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {cartItems.length}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/"
          className="text-green-600 hover:underline mb-4 inline-block"
        >
          ← Quay lại
        </Link>

        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="md:flex">
            <div className="md:w-1/2">
              <img
                src={product.image}
                alt={product.name}
                className="w-full h-96 object-cover"
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://via.placeholder.com/800x600?text=No+Image';
                }}
              />
            </div>
            <div className="md:w-1/2 p-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-4">
                {product.name}
              </h1>
              <div className="mb-6">
                <p className="text-gray-600 text-sm mb-1">
                  {(() => {
                    // Kiểm tra trứng - hiển thị "10 quả" hoặc "20 quả" cho trứng cút
                    const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                                  (product.category && product.category.includes('Trứng')) ||
                                  product.name.toLowerCase().includes('trứng');
                    
                    if (isEgg) {
                      const eggUnit = product.name.toLowerCase().includes('cút') ? '20 quả' : '10 quả';
                      return `Giá: ${(product.base_unit_price || product.price).toLocaleString('vi-VN')} ₫ / ${eggUnit}`;
                    }
                    
                    if (product.unit_type === 'piece') {
                      return 'Giá: ';
                    } else if (product.unit_type === 'kg' || product.unit_type === 'gram') {
                      return `Giá: ${(product.base_unit_price || product.price).toLocaleString('vi-VN')} ₫ / 1 kg`;
                    } else {
                      return `Giá: ${(product.base_unit_price || product.price).toLocaleString('vi-VN')} ₫ / 1 lít`;
                    }
                  })()}
                </p>
                {calculatedPrice !== null && (
                  <p className="text-green-600 font-bold text-3xl">
                    {calculatedPrice.toLocaleString('vi-VN')} ₫
                  </p>
                )}
              </div>

              {product.description && (
                <p className="text-gray-600 mb-6">{product.description}</p>
              )}

              {product.stock !== undefined && (
                <p className="text-sm text-gray-500 mb-4">
                  Tồn kho: {product.stock} sản phẩm
                </p>
              )}

              {product.unit_type === 'piece' ? (
                <div className="flex items-center gap-4 mb-6">
                  <label className="text-gray-700 font-medium">Số lượng:</label>
                  <div className="flex items-center border rounded-lg">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="px-3 py-2 text-gray-600 hover:bg-gray-100"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, parseInt(e.target.value) || 1))
                      }
                      className="w-16 text-center border-0 focus:ring-0"
                    />
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      className="px-3 py-2 text-gray-600 hover:bg-gray-100"
                    >
                      +
                    </button>
                  </div>
                </div>
              ) : (product.unit_type === 'kg' || product.unit_type === 'gram') ? (
                <div className="mb-6">
                  <label className="block text-gray-700 font-medium mb-2">Trọng lượng:</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={weightValueInput}
                      onChange={(e) => {
                        const value = e.target.value;
                        setWeightValueInput(value);
                        // Cập nhật weightValue nếu là số hợp lệ
                        if (value === '' || value === null || value === undefined) {
                          setWeightValue(null);
                        } else {
                          const numValue = parseFloat(value);
                          if (!isNaN(numValue) && numValue > 0) {
                            setWeightValue(numValue);
                          } else {
                            setWeightValue(null);
                          }
                        }
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        // Cho phép bỏ trống, chỉ format nếu có giá trị hợp lệ
                        if (value && value.trim() !== '') {
                          const numValue = parseFloat(value);
                          if (!isNaN(numValue) && numValue > 0) {
                            setWeightValueInput(numValue.toString());
                            setWeightValue(numValue);
                          } else {
                            // Giá trị không hợp lệ, giữ nguyên input nhưng set weightValue = null
                            setWeightValue(null);
                          }
                        } else {
                          // Bỏ trống - cho phép
                          setWeightValue(null);
                        }
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900"
                    />
                    <select
                      value={weightUnit}
                      onChange={(e) => setWeightUnit(e.target.value as 'kg' | 'gram')}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900"
                    >
                      <option value="kg">kg</option>
                      <option value="gram">gram</option>
                    </select>
                  </div>
                </div>
              ) : (product.unit_type === 'liter' || product.unit_type === 'ml') ? (
                <div className="mb-6">
                  <label className="block text-gray-700 font-medium mb-2">Thể tích:</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={weightValueInput}
                      onChange={(e) => {
                        const value = e.target.value;
                        setWeightValueInput(value);
                        // Cập nhật weightValue nếu là số hợp lệ
                        if (value === '' || value === null || value === undefined) {
                          setWeightValue(null);
                        } else {
                          const numValue = parseFloat(value);
                          if (!isNaN(numValue) && numValue > 0) {
                            setWeightValue(numValue);
                          } else {
                            setWeightValue(null);
                          }
                        }
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        // Cho phép bỏ trống, chỉ format nếu có giá trị hợp lệ
                        if (value && value.trim() !== '') {
                          const numValue = parseFloat(value);
                          if (!isNaN(numValue) && numValue > 0) {
                            setWeightValueInput(numValue.toString());
                            setWeightValue(numValue);
                          } else {
                            // Giá trị không hợp lệ, giữ nguyên input nhưng set weightValue = null
                            setWeightValue(null);
                          }
                        } else {
                          // Bỏ trống - cho phép
                          setWeightValue(null);
                        }
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900"
                    />
                    <select
                      value={weightUnit}
                      onChange={(e) => setWeightUnit(e.target.value as 'liter' | 'ml')}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500 text-gray-900"
                    >
                      <option value="liter">lít</option>
                      <option value="ml">ml</option>
                    </select>
                  </div>
                </div>
              ) : null}

              <button
                onClick={handleAddToCart}
                disabled={adding || (product.unit_type !== 'piece' && (!weightValue || weightValue <= 0))}
                className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {adding ? 'Đang thêm...' : 'Thêm vào giỏ hàng'}
              </button>
              {product.unit_type !== 'piece' && (!weightValue || weightValue <= 0) && (
                <p className="text-sm text-red-600 mt-2 text-center">
                  Vui lòng nhập trọng lượng để thêm vào giỏ hàng
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Sản phẩm liên quan */}
        {relatedProducts.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              Sản phẩm liên quan
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {relatedProducts.map((relatedProduct) => (
                <Link
                  key={relatedProduct.id}
                  href={`/product/${relatedProduct.id}`}
                  className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition"
                >
                  <div className="aspect-w-16 aspect-h-9 bg-gray-200">
                    <img
                      src={relatedProduct.image}
                      alt={relatedProduct.name}
                      className="w-full h-40 object-cover"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://via.placeholder.com/400x300?text=No+Image';
                      }}
                    />
                  </div>
                  <div className="p-3">
                    <h3 className="font-semibold text-sm text-gray-900 mb-1 line-clamp-2">
                      {relatedProduct.name}
                    </h3>
                    <p className="text-green-600 font-bold text-base">
                      {relatedProduct.price.toLocaleString('vi-VN')} ₫
                    </p>
                    {relatedProduct.unit_type && relatedProduct.unit_type !== 'piece' && (
                      <p className="text-xs text-gray-500 mt-1">
                        {relatedProduct.unit_type === 'kg' || relatedProduct.unit_type === 'gram'
                          ? `${(relatedProduct.base_unit_price || relatedProduct.price).toLocaleString('vi-VN')} ₫ / 1 kg`
                          : `${(relatedProduct.base_unit_price || relatedProduct.price).toLocaleString('vi-VN')} ₫ / 1 lít`}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>

      <AIChatbox cartItems={cartItems} />
      
      {/* Toast notification */}
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast({ ...toast, isVisible: false })}
        duration={3000}
      />
    </div>
  );
}

