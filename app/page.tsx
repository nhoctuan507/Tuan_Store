'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { Product } from '@/lib/types';
import AIChatbox from '@/components/AIChatbox';
import UserMenu from '@/components/UserMenu';
import HomeCategoryBar from '@/components/HomeCategoryBar';

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    const error = new Error('An error occurred while fetching the data.');
    (error as any).info = await res.json();
    (error as any).status = res.status;
    throw error;
  }
  return res.json();
};

interface SubCategory {
  name: string;
  count: number;
}

interface HierarchicalCategory {
  main: string;
  mainCategory: string;
  count: number;
  subs: SubCategory[];
}

const CITY_OPTIONS = ['TP. Hồ Chí Minh', 'Hà Nội'];

const DISTRICT_OPTIONS: Record<string, string[]> = {
  'TP. Hồ Chí Minh': ['Quận 1', 'Quận 4', 'Quận 7', 'Thủ Đức'],
  'Hà Nội': ['Quận Ba Đình', 'Quận Hoàn Kiếm', 'Quận Cầu Giấy'],
};

const WARD_OPTIONS: Record<string, string[]> = {
  'Quận 1': ['Phường Bến Nghé', 'Phường Đa Kao', 'Phường Nguyễn Cư Trinh'],
  'Quận 4': ['Phường 1', 'Phường 3', 'Phường 6', 'Phường 9'],
  'Quận 7': ['Phường Tân Phong', 'Phường Tân Phú', 'Phường Tân Phong'],
  'Thủ Đức': ['Phường Hiệp Bình Chánh', 'Phường Linh Trung', 'Phường Linh Tây'],
  'Quận Ba Đình': ['Phường Điện Biên', 'Phường Kim Mã', 'Phường Ngọc Hà'],
  'Quận Hoàn Kiếm': ['Phường Hàng Bạc', 'Phường Hàng Bài', 'Phường Tràng Tiền'],
  'Quận Cầu Giấy': ['Phường Dịch Vọng', 'Phường Nghĩa Tân', 'Phường Yên Hòa'],
};

export default function Home() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [hierarchicalCategories, setHierarchicalCategories] = useState<HierarchicalCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [useAlternateReceiver, setUseAlternateReceiver] = useState(false);
  const [shippingAddress, setShippingAddress] = useState({
    city: CITY_OPTIONS[0],
    district: DISTRICT_OPTIONS[CITY_OPTIONS[0]][0],
    ward: WARD_OPTIONS[DISTRICT_OPTIONS[CITY_OPTIONS[0]][0]][0],
    street: '',
    receiverName: 'Anh Pham Thanh Tuan',
    phone: '0338580897',
    altReceiverName: '',
    altReceiverPhone: '',
  });

  // Tùy biến danh sách city/district/ward để vẫn hiển thị được giá trị lấy từ GPS
  const cityOptions = useMemo(() => {
    if (!shippingAddress.city) return CITY_OPTIONS;
    if (CITY_OPTIONS.includes(shippingAddress.city)) return CITY_OPTIONS;
    return [shippingAddress.city, ...CITY_OPTIONS];
  }, [shippingAddress.city]);

  const baseDistrictOptions = DISTRICT_OPTIONS[shippingAddress.city] || [];
  const districtOptions = useMemo(() => {
    if (!shippingAddress.district) return baseDistrictOptions;
    if (baseDistrictOptions.includes(shippingAddress.district)) return baseDistrictOptions;
    return [shippingAddress.district, ...baseDistrictOptions];
  }, [shippingAddress.city, shippingAddress.district, baseDistrictOptions]);

  const baseWardOptions =
    shippingAddress.district ? WARD_OPTIONS[shippingAddress.district] || [] : [];
  const wardOptions = useMemo(() => {
    if (!shippingAddress.ward) return baseWardOptions;
    if (baseWardOptions.includes(shippingAddress.ward)) return baseWardOptions;
    return [shippingAddress.ward, ...baseWardOptions];
  }, [shippingAddress.district, shippingAddress.ward, baseWardOptions]);
  const displayReceiverName =
    useAlternateReceiver && shippingAddress.altReceiverName
      ? shippingAddress.altReceiverName
      : shippingAddress.receiverName;
  const displayReceiverPhone =
    useAlternateReceiver && shippingAddress.altReceiverPhone
      ? shippingAddress.altReceiverPhone
      : shippingAddress.phone;
  
  const handleCityChange = (city: string) => {
    const newDistrict = (DISTRICT_OPTIONS[city] || [])[0] || '';
    const newWard = newDistrict ? (WARD_OPTIONS[newDistrict] || [])[0] || '' : '';
    setShippingAddress((prev) => ({
      ...prev,
      city,
      district: newDistrict,
      ward: newWard,
    }));
  };

  const handleDistrictChange = (district: string) => {
    const newWard = district ? (WARD_OPTIONS[district] || [])[0] || '' : '';
    setShippingAddress((prev) => ({
      ...prev,
      district,
      ward: newWard,
    }));
  };

  const handleWardChange = (ward: string) => {
    setShippingAddress((prev) => ({
      ...prev,
      ward,
    }));
  };

  const handleGetCurrentLocation = async () => {
    if (!navigator.geolocation) {
      alert('Trình duyệt của bạn không hỗ trợ lấy vị trí');
      return;
    }

    try {
      setGettingLocation(true);
      // Lấy vị trí GPS
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });

      const { latitude, longitude } = position.coords;

      // Gọi API reverse geocoding
      const response = await fetch(`/api/location/reverse?lat=${latitude}&lng=${longitude}`);
      if (!response.ok) {
        throw new Error('Không thể lấy địa chỉ từ vị trí này');
      }

      const data = await response.json();

      // Map trực tiếp dữ liệu reverse geocoding vào form
      // Không ép buộc vào TP.HCM / Hà Nội nữa để tránh sai khi ở tỉnh khác
      const provinceName = data.province || '';
      const districtName = data.district || '';
      const wardName = data.ward || '';

      setShippingAddress((prev) => ({
        ...prev,
        city: provinceName || prev.city,
        district: districtName || prev.district,
        ward: wardName || prev.ward,
        street: data.street_address || prev.street,
      }));

      alert('Đã lấy vị trí thành công! Vui lòng kiểm tra và điều chỉnh nếu cần.');
    } catch (error: any) {
      console.error('Error getting location:', error);
      alert(`Không thể lấy vị trí: ${error.message || 'Lỗi không xác định'}`);
    } finally {
      setGettingLocation(false);
    }
  };

  const handleSaveAddress = () => {
    setIsAddressModalOpen(false);
  };

  const productsUrl = selectedSubCategory
    ? `/api/products?subCategory=${encodeURIComponent(selectedSubCategory)}`
    : selectedCategory
    ? `/api/products?category=${encodeURIComponent(selectedCategory)}`
    : '/api/products';
  const { data, error, isLoading, mutate } = useSWR(productsUrl, fetcher, {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    refreshInterval: 0, // Disable auto-refresh, but allow manual refresh
  });
  const { data: hierarchicalCategoriesData, mutate: mutateCategories } = useSWR('/api/products/categories/hierarchical', fetcher, {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
  });
  const [cartItems, setCartItems] = useState<any[]>([]);

  // Search functionality
  useEffect(() => {
    if (!searchQuery || searchQuery.trim() === '') {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timeoutId = setTimeout(async () => {
      try {
        const response = await fetch(`/api/products/search?q=${encodeURIComponent(searchQuery)}`);
        const result = await response.json();
        setSearchResults(result.products || []);
      } catch (error) {
        console.error('Error searching products:', error);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300); // Debounce 300ms

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  // Debug logging
  useEffect(() => {
    if (data) {
      console.log('Products data received:', data);
      console.log('Products count:', data?.products?.length || 0);
    }
    if (error) {
      console.error('Error fetching products:', error);
    }
  }, [data, error]);

  const refreshCart = () => {
    fetch('/api/cart')
      .then((res) => res.json())
      .then((data) => setCartItems(data.items || []))
      .catch((err) => console.error('Error loading cart:', err));
  };

  useEffect(() => {
    // Load cart items
    refreshCart();
  }, []);

  useEffect(() => {
    if (hierarchicalCategoriesData?.categories) {
      setHierarchicalCategories(hierarchicalCategoriesData.categories);
      // Auto-expand categories with sub-categories
      const toExpand = new Set<string>();
      hierarchicalCategoriesData.categories.forEach((cat: HierarchicalCategory) => {
        if (cat.subs && cat.subs.length > 0) {
          toExpand.add(cat.main);
        }
      });
      setExpandedCategories(toExpand);
    }
  }, [hierarchicalCategoriesData]);

  const toggleCategory = (main: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(main)) {
      newExpanded.delete(main);
    } else {
      newExpanded.add(main);
    }
    setExpandedCategories(newExpanded);
  };

  const handleCategoryClick = (mainCategory: string) => {
    setSelectedCategory(mainCategory);
    setSelectedSubCategory(null);
  };

  const handleSubCategoryClick = (subCategory: string) => {
    setSelectedSubCategory(subCategory);
    setSelectedCategory(null);
  };

  const handleAllProductsClick = () => {
    setSelectedCategory(null);
    setSelectedSubCategory(null);
  };

  // Refresh data when window regains focus (e.g., after updating products in admin)
  useEffect(() => {
    const handleFocus = () => {
      mutate();
      mutateCategories();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [mutate, mutateCategories]);

  // Use search results if searching, otherwise use normal products
  const products: Product[] = searchQuery ? searchResults : (data?.products || []);

  // Nhóm sản phẩm theo sub_category khi không có filter
  const productGroups = useMemo(() => {
    // Không nhóm khi đang tìm kiếm
    if (searchQuery) {
      return null;
    }
    
    if (selectedCategory || selectedSubCategory) {
      // Nếu có filter, trả về null để hiển thị bình thường
      return null;
    }

    if (!hierarchicalCategories || hierarchicalCategories.length === 0) {
      return null;
    }

    // Nhóm sản phẩm theo sub_category
    const grouped = new Map<string, Product[]>();
    
    products.forEach((product) => {
      if (product.sub_category) {
        if (!grouped.has(product.sub_category)) {
          grouped.set(product.sub_category, []);
        }
        grouped.get(product.sub_category)!.push(product);
      }
    });

    // Sắp xếp theo thứ tự trong hierarchicalCategories (theo sub-categories)
    const orderedGroups: Array<{ sub: string; products: Product[] }> = [];
    
    hierarchicalCategories.forEach((cat: HierarchicalCategory) => {
      if (cat.subs && cat.subs.length > 0) {
        cat.subs.forEach((sub) => {
          if (grouped.has(sub.name)) {
            const subProducts = grouped.get(sub.name)!;
            // Chỉ lấy 5 sản phẩm đầu tiên
            orderedGroups.push({ 
              sub: sub.name, 
              products: subProducts.slice(0, 5) 
            });
            grouped.delete(sub.name);
          }
        });
      }
    });

    // Thêm các sub-category còn lại (không nằm trong hierarchical structure)
    grouped.forEach((prods, sub) => {
      orderedGroups.push({ 
        sub, 
        products: prods.slice(0, 5) // Chỉ lấy 5 sản phẩm đầu tiên
      });
    });

    return orderedGroups.length > 0 ? orderedGroups : null;
  }, [products, hierarchicalCategories, selectedCategory, selectedSubCategory, searchQuery]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#39C05B] shadow-sm sticky top-0 z-40 border-t-4 border-[#0EA5E9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col gap-4">
            {/* Top row: Logo and Actions */}
            <div className="flex justify-between items-center">
              <Link href="/" className="text-2xl font-bold text-white">
                🛒 Tuấn Store
              </Link>
              <div className="flex items-center gap-4">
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
                <UserMenu />
              </div>
            </div>
            {/* Search bar + location selector */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Tìm kiếm sản phẩm..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-4 py-2 pl-10 pr-10 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900"
                  />
                  <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
                    {isSearching ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-green-600"></div>
                    ) : (
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    )}
                  </div>
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setIsAddressModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white bg-opacity-90 text-green-700 rounded-full border border-white border-opacity-30 hover:bg-opacity-100 transition"
                >
                  <span className="text-xl">📍</span>
                  <div className="text-left">
                    <p className="text-xs text-gray-600">Chọn vị trí giao gần bạn</p>
                    <p className="text-sm font-semibold text-green-800">
                      {shippingAddress.ward}, {shippingAddress.district}
                    </p>
                  </div>
                  <svg className="w-4 h-4 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
              <div className="text-xs text-white">
                Giao tới: <span className="font-semibold">{shippingAddress.street || 'Chưa có địa chỉ cụ thể'}, {shippingAddress.ward}, {shippingAddress.district}, {shippingAddress.city}</span> · Người nhận: <span className="font-semibold">{displayReceiverName} - {displayReceiverPhone}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Welcome hero banner kiểu full-width - ngay dưới header */}
      <section>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative h-52 sm:h-64 lg:h-72 rounded-2xl overflow-hidden">
            <img
              src="/icons/welcome-banner.png"
              alt="Bữa ăn gia đình ấm cúng"
              className="w-full h-full object-cover"
              loading="lazy"
            />
            {/* Lớp phủ tối để chữ nổi bật */}
            <div className="absolute inset-0 bg-black bg-opacity-35"></div>
            {/* Nội dung chữ ở giữa giống mẫu nhà hàng */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white drop-shadow">
                Chào mừng đến với <span className="text-green-300">Tuấn Store</span>
              </h1>
              <p className="mt-3 text-sm sm:text-base lg:text-lg text-gray-100 font-semibold drop-shadow">
                Nơi đi chợ là vấn đề nhỏ
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Thanh danh mục ngang dưới welcome banner */}
      <div className="bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3">
          <HomeCategoryBar
            onSelectCategory={(category) => {
              setSelectedCategory(category);
              setSelectedSubCategory(null);
            }}
            onSelectSubCategory={(subCategory) => {
              setSelectedSubCategory(subCategory);
              setSelectedCategory(null);
            }}
          />
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-6">
          {/* Sidebar Categories */}
          <aside className="w-64 flex-shrink-0 hidden lg:block">
            <div className="bg-white rounded-lg shadow-md sticky top-24">
              {/* Header */}
              <div className="bg-green-600 text-white px-4 py-3 flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span className="font-bold uppercase">Danh mục sản phẩm</span>
              </div>
              
              <div className="p-0">
                {/* Khuyến mãi sốc */}
                <div className="border-b border-gray-200">
                  <div className="px-4 py-3 flex items-center gap-2 bg-white hover:bg-gray-50 transition">
                    <span className="text-red-500 font-bold text-lg">%</span>
                    <span className="font-bold uppercase text-gray-900">Khuyến mãi sốc</span>
                  </div>
                </div>

                {/* Tất cả sản phẩm */}
                <div className="border-b border-gray-200">
                  <button
                    onClick={handleAllProductsClick}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between transition ${
                      selectedCategory === null && selectedSubCategory === null
                        ? 'bg-green-50 text-green-700 font-semibold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <span>Tất cả sản phẩm</span>
                    <span className="text-xs text-gray-500">
                      {data?.products?.length || 0}
                    </span>
                  </button>
                </div>

                {/* Hierarchical Categories */}
                {hierarchicalCategories.map((cat) => (
                  <div key={cat.main} className="border-b border-gray-200">
                    {/* Main Category */}
                    <button
                      onClick={() => {
                        if (cat.subs && cat.subs.length > 0) {
                          toggleCategory(cat.main);
                        } else {
                          handleCategoryClick(cat.mainCategory);
                        }
                      }}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between transition ${
                        selectedCategory === cat.mainCategory && selectedSubCategory === null
                          ? 'bg-green-50 text-green-700 font-semibold'
                          : 'text-blue-700 hover:bg-gray-50 font-bold'
                      }`}
                    >
                      <span className="uppercase text-sm">{cat.main}</span>
                      {cat.subs && cat.subs.length > 0 && (
                        <svg
                          className={`w-4 h-4 transition-transform ${
                            expandedCategories.has(cat.main) ? 'rotate-180' : ''
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      )}
                    </button>

                    {/* Sub Categories */}
                    {cat.subs && cat.subs.length > 0 && expandedCategories.has(cat.main) && (
                      <div className="bg-gray-50">
                        {cat.subs.map((sub) => (
                          <button
                            key={sub.name}
                            onClick={() => handleSubCategoryClick(sub.name)}
                            className={`w-full text-left px-8 py-2 flex items-center justify-between transition ${
                              selectedSubCategory === sub.name
                                ? 'bg-green-100 text-green-700 font-semibold'
                                : 'text-gray-700 hover:bg-gray-100'
                            }`}
                          >
                            <span>{sub.name}</span>
                            {sub.count > 0 && (
                              <span className="text-xs text-gray-500">{sub.count}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-3xl font-bold text-gray-900">
                {searchQuery
                  ? `Kết quả tìm kiếm: "${searchQuery}" (${products.length} sản phẩm)`
                  : selectedSubCategory 
                  ? selectedSubCategory 
                  : selectedCategory 
                  ? selectedCategory 
                  : 'Danh sách sản phẩm'}
              </h1>
              {(selectedCategory || selectedSubCategory) && !searchQuery && (
                <button
                  onClick={handleAllProductsClick}
                  className="text-sm text-green-600 hover:text-green-700 font-medium"
                >
                  Xem tất cả →
                </button>
              )}
            </div>

            {/* Mobile Category Filter */}
            <div className="lg:hidden mb-4">
              <select
                value={selectedSubCategory || selectedCategory || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value.startsWith('sub:')) {
                    handleSubCategoryClick(value.replace('sub:', ''));
                  } else if (value) {
                    handleCategoryClick(value);
                  } else {
                    handleAllProductsClick();
                  }
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-green-500 focus:border-green-500"
              >
                <option value="">Tất cả sản phẩm</option>
                {hierarchicalCategories.map((cat) => (
                  <optgroup key={cat.main} label={cat.main}>
                    <option value={cat.mainCategory}>
                      {cat.main} ({cat.count})
                    </option>
                    {cat.subs && cat.subs.map((sub) => (
                      <option key={sub.name} value={`sub:${sub.name}`}>
                        └ {sub.name} ({sub.count})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

        {isLoading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            <p className="mt-2 text-gray-600">Đang tải...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            <p className="font-semibold">Lỗi khi tải sản phẩm</p>
            <p className="text-sm mt-1">
              {error.info?.error || error.message || 'Vui lòng thử lại sau.'}
            </p>
            {error.info?.details && (
              <p className="text-xs mt-1 opacity-75">{error.info.details}</p>
            )}
          </div>
        )}

        {!isLoading && !error && products.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-600">Chưa có sản phẩm nào.</p>
            <p className="text-sm text-gray-500 mt-2">
              Chạy API /api/admin/seed để thêm dữ liệu mẫu.
            </p>
          </div>
        )}

        {/* Hiển thị sản phẩm theo nhóm khi không có filter */}
        {!isLoading && !error && productGroups && productGroups.length > 0 ? (
          productGroups.map((group) => {
            // Đếm tổng số sản phẩm trong sub-category này
            const totalProducts = products.filter(p => p.sub_category === group.sub).length;
            const hasMore = totalProducts > group.products.length;
            
            return (
              <div key={group.sub} className="mb-8">
                {/* Header lớn cho mỗi nhóm - dùng sub_category */}
                <div className="bg-green-500 text-white px-6 py-4 mb-4 rounded-t-lg flex items-center justify-center">
                  <h2 className="text-2xl font-bold uppercase text-center">{group.sub}</h2>
                </div>
                
                {/* Grid sản phẩm - chỉ hiển thị 5 sản phẩm */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-4">
                {group.products.map((product) => {
                  // Format giá theo unit_type
                  const getPriceUnit = () => {
                    // Kiểm tra trứng - hiển thị "10 quả" hoặc "20 quả" cho trứng cút
                    const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                                  (product.category && product.category.includes('Trứng')) ||
                                  product.name.toLowerCase().includes('trứng');
                    
                    if (isEgg) {
                      // Trứng cút thường là 20 quả
                      if (product.name.toLowerCase().includes('cút')) {
                        return '20 quả';
                      }
                      // Các loại trứng khác là 10 quả
                      return '10 quả';
                    }
                    // Kiểm tra củ quả - hiển thị "kg"
                    if (product.sub_category === 'Củ, quả') {
                      return 'kg';
                    }
                    // Kiểm tra rau lá - hiển thị "bó"
                    if (product.sub_category === 'Rau lá') {
                      return 'bó';
                    }
                    if (product.category && product.category.includes('Rau') && product.sub_category !== 'Củ, quả') {
                      return 'bó';
                    }
                    // Mặc định theo unit_type
                    if (product.unit_type === 'piece') {
                      return 'con';
                    } else if (product.unit_type === 'kg' || product.unit_type === 'gram') {
                      return 'kg';
                    } else if (product.unit_type === 'liter' || product.unit_type === 'ml') {
                      return 'chai';
                    } else {
                      return '';
                    }
                  };

                  const priceUnit = getPriceUnit();
                  const displayPrice = product.price;
                  const basePrice = product.base_unit_price || product.price;

                  return (
                    <Link
                      key={product.id}
                      href={`/product/${product.id}`}
                      className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition flex flex-col"
                    >
                      <div className="relative aspect-w-16 aspect-h-9 bg-gray-200 flex-1">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-32 object-cover"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://via.placeholder.com/400x300?text=No+Image';
                          }}
                        />
                        {product.stock !== undefined && product.stock < 20 && (
                          <div className="absolute top-2 right-2 bg-yellow-400 text-yellow-900 text-xs font-bold px-2 py-1 rounded">
                            Còn {product.stock} suất
                          </div>
                        )}
                      </div>
                      <div className="p-3">
                        <h3 className="font-semibold text-base text-gray-900 mb-2 line-clamp-2 min-h-[2.5rem]">
                          {product.name}
                        </h3>
                        <div className="mb-2">
                          <p className="text-green-600 font-bold text-lg">
                            {displayPrice.toLocaleString('vi-VN')} ₫{priceUnit ? ` / ${priceUnit}` : ''}
                          </p>
                          {product.unit_type && product.unit_type !== 'piece' && basePrice !== displayPrice && (
                            <p className="text-xs text-gray-400 line-through mt-1">
                              {basePrice.toLocaleString('vi-VN')} ₫ / {product.unit_type === 'kg' || product.unit_type === 'gram' ? '1 kg' : '1 lít'}
                            </p>
                          )}
                        </div>
                        {product.stock !== undefined && product.stock > 0 && product.stock <= 100 && (
                          <div className="mt-2">
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                              <div 
                                className="bg-yellow-400 h-1.5 rounded-full transition-all" 
                                style={{ width: `${Math.min((product.stock / 100) * 100, 100)}%` }}
                              ></div>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">Còn {product.stock} suất</p>
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
                </div>
                
                {/* Nút "Xem thêm" nếu có nhiều hơn 5 sản phẩm */}
                {hasMore && (
                  <div className="text-center mb-6">
                    <button
                      onClick={() => handleSubCategoryClick(group.sub)}
                      className="text-green-600 hover:text-green-700 font-medium text-sm"
                    >
                      Xem thêm {group.sub} &gt;
                    </button>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          /* Hiển thị sản phẩm bình thường khi có filter */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {products.map((product) => {
            // Format giá theo unit_type
            const getPriceUnit = () => {
              // Kiểm tra trứng - hiển thị "10 quả" hoặc "20 quả" cho trứng cút
              const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                            (product.category && product.category.includes('Trứng')) ||
                            product.name.toLowerCase().includes('trứng');
              
              if (isEgg) {
                // Trứng cút thường là 20 quả
                if (product.name.toLowerCase().includes('cút')) {
                  return '20 quả';
                }
                // Các loại trứng khác là 10 quả
                return '10 quả';
              }
              // Kiểm tra củ quả - hiển thị "kg"
              if (product.sub_category === 'Củ, quả') {
                return 'kg';
              }
              // Kiểm tra rau lá - hiển thị "bó"
              if (product.sub_category === 'Rau lá') {
                return 'bó';
              }
              if (product.category && product.category.includes('Rau') && product.sub_category !== 'Củ, quả') {
                return 'bó';
              }
              // Mặc định theo unit_type
              if (product.unit_type === 'piece') {
                return 'con';
              } else if (product.unit_type === 'kg' || product.unit_type === 'gram') {
                return 'kg';
              } else if (product.unit_type === 'liter' || product.unit_type === 'ml') {
                return 'chai';
              } else {
                return '';
              }
            };

            const priceUnit = getPriceUnit();
            const displayPrice = product.price;
            const basePrice = product.base_unit_price || product.price;

            return (
              <Link
                key={product.id}
                href={`/product/${product.id}`}
                className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition flex flex-col"
              >
                <div className="relative aspect-w-16 aspect-h-9 bg-gray-200 flex-1">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-32 object-cover"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://via.placeholder.com/400x300?text=No+Image';
                    }}
                  />
                  {product.stock !== undefined && product.stock < 20 && (
                    <div className="absolute top-2 right-2 bg-yellow-400 text-yellow-900 text-xs font-bold px-2 py-1 rounded">
                      Còn {product.stock} suất
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h3 className="font-semibold text-base text-gray-900 mb-2 line-clamp-2 min-h-[2.5rem]">
                    {product.name}
                  </h3>
                  <div className="mb-2">
                    <p className="text-green-600 font-bold text-lg">
                      {displayPrice.toLocaleString('vi-VN')} ₫{priceUnit ? ` / ${priceUnit}` : ''}
                    </p>
                    {product.unit_type && product.unit_type !== 'piece' && basePrice !== displayPrice && (
                      <p className="text-xs text-gray-400 line-through mt-1">
                        {basePrice.toLocaleString('vi-VN')} ₫ / {product.unit_type === 'kg' || product.unit_type === 'gram' ? '1 kg' : '1 lít'}
                      </p>
                    )}
                  </div>
                  {product.stock !== undefined && product.stock > 0 && product.stock <= 100 && (
                    <div className="mt-2">
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div 
                          className="bg-yellow-400 h-1.5 rounded-full transition-all" 
                          style={{ width: `${Math.min((product.stock / 100) * 100, 100)}%` }}
                        ></div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">Còn {product.stock} suất</p>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
          </div>
        )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-8 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-gray-600">
          <div className="text-center md:text-left">
            <p className="font-semibold text-gray-800">Tuấn Store</p>
            <p>Giải pháp đi chợ thông minh, nhanh và tiện lợi.</p>
          </div>
          <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4">
            <p>© {new Date().getFullYear()} Tuấn Store. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {isAddressModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Địa chỉ nhận hàng</h2>
              <button
                onClick={() => setIsAddressModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
                aria-label="Đóng"
              >
                ×
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Thông tin vị trí giúp giao hàng đúng giờ và tính phí giao chính xác hơn.
            </p>

            <button 
              onClick={handleGetCurrentLocation}
              disabled={gettingLocation}
              className="w-full mb-4 py-2 border-2 border-green-500 text-green-600 rounded-lg hover:bg-green-50 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tỉnh/Thành phố</label>
                <select
                  value={shippingAddress.city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  {CITY_OPTIONS.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quận/Huyện</label>
                <select
                  value={shippingAddress.district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  {districtOptions.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phường/Xã</label>
                <select
                  value={shippingAddress.ward}
                  onChange={(e) => handleWardChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  {wardOptions.map((ward) => (
                    <option key={ward} value={ward}>
                      {ward}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Số nhà, tên đường</label>
                <input
                  type="text"
                  value={shippingAddress.street}
                  onChange={(e) =>
                    setShippingAddress((prev) => ({
                      ...prev,
                      street: e.target.value,
                    }))
                  }
                  placeholder="Ví dụ: 123 Nguyễn Tất Thành"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Người nhận</label>
                  <input
                    type="text"
                    value={shippingAddress.receiverName}
                    onChange={(e) =>
                      setShippingAddress((prev) => ({
                        ...prev,
                        receiverName: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Số điện thoại</label>
                  <input
                    type="tel"
                    value={shippingAddress.phone}
                    onChange={(e) =>
                      setShippingAddress((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={useAlternateReceiver}
                  onChange={(e) => setUseAlternateReceiver(e.target.checked)}
                  className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                />
                Gọi người khác nhận hàng (nếu có)
              </label>

              {useAlternateReceiver && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tên người nhận</label>
                    <input
                      type="text"
                      value={shippingAddress.altReceiverName}
                      onChange={(e) =>
                        setShippingAddress((prev) => ({
                          ...prev,
                          altReceiverName: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">SĐT người nhận</label>
                    <input
                      type="tel"
                      value={shippingAddress.altReceiverPhone}
                      onChange={(e) =>
                        setShippingAddress((prev) => ({
                          ...prev,
                          altReceiverPhone: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setIsAddressModalOpen(false)}
                className="px-4 py-2 rounded-full border border-gray-300 text-gray-600 hover:bg-gray-50"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveAddress}
                className="px-5 py-2 rounded-full bg-green-600 text-white font-semibold hover:bg-green-700"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        </div>
      )}

      <AIChatbox cartItems={cartItems} onCartUpdate={refreshCart} />
    </div>
  );
}

