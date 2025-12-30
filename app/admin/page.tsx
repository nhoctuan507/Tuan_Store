'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Product } from '@/lib/types';

export default function AdminDashboard() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    image: '',
    price: '',
    tags: '',
    description: '',
    stock: '',
    unit_type: 'piece' as 'kg' | 'gram' | 'liter' | 'ml' | 'piece',
    base_unit_price: '',
    category: '',
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [pasteAreaActive, setPasteAreaActive] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'products' | 'orders'>('dashboard');
  const [dashboardRange, setDashboardRange] = useState<
    'today' | 'thisWeek' | 'thisMonth' | 'thisYear' | 'all'
  >('thisMonth');

  useEffect(() => {
    checkAuthAndLoadProducts();
  }, []);

  const checkAuthAndLoadProducts = async () => {
    try {
      const userResponse = await fetch('/api/auth/me');
      if (!userResponse.ok) {
        router.push('/login');
        return;
      }
      const userData = await userResponse.json();
      if (userData.user.role !== 'admin') {
        router.push('/');
        return;
      }
      await Promise.all([loadProducts(), loadOrders()]);
    } catch (error) {
      console.error('Error checking auth:', error);
      router.push('/login');
    }
  };

  const loadProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/products');
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to load products');
      }
      const data = await response.json();
      setProducts(data.products);
    } catch (error: any) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const loadOrders = async () => {
    try {
      const response = await fetch('/api/admin/orders');
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to load orders');
      }
      const data = await response.json();
      setOrders(data.orders || []);
    } catch (error: any) {
      console.error('Error loading orders:', error);
      setError(error.message || 'Error loading orders');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to update order');
      }

      await loadOrders();
    } catch (error: any) {
      console.error('Error updating order status:', error);
      alert(error.message || 'Không thể cập nhật trạng thái đơn hàng');
    }
  };

  // Thống kê Dashboard theo khoảng thời gian
  const dashboardStats = useMemo(() => {
    if (!orders || orders.length === 0) {
      return {
        orders: [],
        totalOrders: 0,
        totalRevenue: 0,
        totalCustomers: 0,
      };
    }

    const now = new Date();
    let start: Date | null = null;

    if (dashboardRange === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (dashboardRange === 'thisWeek') {
      const day = now.getDay(); // 0 (Sun) - 6 (Sat)
      const diff = (day === 0 ? -6 : 1) - day; // Monday as first day
      const monday = new Date(now);
      monday.setDate(now.getDate() + diff);
      start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate());
    } else if (dashboardRange === 'thisMonth') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (dashboardRange === 'thisYear') {
      start = new Date(now.getFullYear(), 0, 1);
    } else {
      start = null; // all
    }

    const filtered = orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;
      if (!start) return true;
      return d >= start && d <= now;
    });

    const totalOrders = filtered.length;
    const totalRevenue = filtered.reduce(
      (sum: number, o: any) => sum + (typeof o.totalAmount === 'number' ? o.totalAmount : parseFloat(o.totalAmount || 0)),
      0
    );

    const customerSet = new Set<string>();
    filtered.forEach((o: any) => {
      if (o.shippingPhone) {
        customerSet.add(o.shippingPhone);
      } else if (o.sessionId) {
        customerSet.add(o.sessionId);
      }
    });

    return {
      orders: filtered,
      totalOrders,
      totalRevenue,
      totalCustomers: customerSet.size,
    };
  }, [orders, dashboardRange]);

  const handleOpenModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        image: product.image,
        price: product.price.toString(),
        tags: product.tags.join(', '),
        description: product.description || '',
        stock: product.stock?.toString() || '100',
        unit_type: product.unit_type || 'piece',
        base_unit_price: product.base_unit_price?.toString() || product.price.toString(),
        category: product.category || '',
      });
      setImagePreview(product.image);
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        image: '',
        price: '',
        tags: '',
        description: '',
        stock: '100',
        unit_type: 'piece',
        base_unit_price: '',
        category: '',
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingProduct(null);
    setImagePreview(null);
    setFormData({
      name: '',
      image: '',
      price: '',
      tags: '',
      description: '',
      stock: '100',
      unit_type: 'piece',
      base_unit_price: '',
      category: '',
    });
  };

  const uploadImageFile = async (file: File) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Vui lòng chọn file ảnh');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Kích thước file không được vượt quá 5MB');
      return;
    }

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Lỗi khi upload ảnh');
      }

      const data = await response.json();
      setFormData((prev) => ({ ...prev, image: data.imagePath }));
      setImagePreview(data.imagePath);
    } catch (error: any) {
      console.error('Error uploading image:', error);
      alert(error.message || 'Lỗi khi upload ảnh');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadImageFile(file);
  };

  const handlePasteImage = async (e: React.ClipboardEvent) => {
    e.preventDefault();
    const items = e.clipboardData.items;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        const blob = item.getAsFile();
        if (blob) {
          // Convert blob to File
          const file = new File([blob], `pasted-image-${Date.now()}.png`, {
            type: blob.type || 'image/png',
          });
          await uploadImageFile(file);
          return;
        }
      }
    }
  };

  const handleDropImage = async (e: React.DragEvent) => {
    e.preventDefault();
    setPasteAreaActive(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        await uploadImageFile(file);
      } else {
        alert('Vui lòng kéo thả file ảnh');
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setPasteAreaActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setPasteAreaActive(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tagsArray = formData.tags.split(',').map((t) => t.trim()).filter((t) => t);
      const productData = {
        name: formData.name,
        image: formData.image,
        price: parseFloat(formData.price),
        tags: tagsArray,
        description: formData.description,
        stock: parseInt(formData.stock),
        unit_type: formData.unit_type,
        base_unit_price: formData.base_unit_price ? parseFloat(formData.base_unit_price) : parseFloat(formData.price),
        category: formData.category || '',
      };

      let response;
      if (editingProduct) {
        response = await fetch(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(productData),
        });
      } else {
        response = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(productData),
        });
      }

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to save product');
      }

      handleCloseModal();
      await loadProducts();
    } catch (error: any) {
      setError(error.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này?')) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete product');
      }

      await loadProducts();
    } catch (error: any) {
      setError(error.message);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
          <p className="mt-2 text-gray-600">Đang tải...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-t-4 border-[#0EA5E9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold text-green-600">🛒 Admin Dashboard</h1>
              <button
                onClick={() => router.push('/')}
                className="px-4 py-2 text-gray-700 hover:text-green-600 transition"
              >
                Về trang chủ
              </button>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs: Dashboard / Sản phẩm / Đơn hàng */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-full text-sm font-semibold ${
                activeTab === 'dashboard'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab('products')}
              className={`px-4 py-2 rounded-full text-sm font-semibold ${
                activeTab === 'products'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Quản lý sản phẩm
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 rounded-full text-sm font-semibold ${
                activeTab === 'orders'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Quản lý đơn hàng
            </button>
          </div>
          {activeTab === 'products' && (
            <button
              onClick={() => handleOpenModal()}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              + Thêm sản phẩm
            </button>
          )}
        </div>

        {/* Chỉ hiển thị dashboard khi ở tab dashboard */}
        {activeTab === 'dashboard' && (
          <section className="mb-8">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {[
                { key: 'today', label: 'Hôm nay' },
                { key: 'thisWeek', label: 'Tuần này' },
                { key: 'thisMonth', label: 'Tháng này' },
                { key: 'thisYear', label: 'Năm nay' },
                { key: 'all', label: 'Tất cả' },
              ].map((opt: any) => (
                <button
                  key={opt.key}
                  onClick={() => setDashboardRange(opt.key)}
                  className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium border ${
                    dashboardRange === opt.key
                      ? 'bg-green-600 text-white border-green-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Hóa đơn</p>
                <p className="text-2xl font-bold text-blue-600">
                  {dashboardStats.totalOrders}
                </p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Doanh thu</p>
                <p className="text-2xl font-bold text-green-600">
                  {dashboardStats.totalRevenue.toLocaleString('vi-VN')} ₫
                </p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Khách hàng</p>
                <p className="text-2xl font-bold text-purple-600">
                  {dashboardStats.totalCustomers}
                </p>
              </div>
            </div>
          </section>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {activeTab === 'products' && (
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Hình ảnh
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tên sản phẩm
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Giá
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tồn kho
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tags
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {products.map((product) => (
                <tr key={product.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-16 w-16 object-cover rounded"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://via.placeholder.com/100?text=No+Image';
                      }}
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">{product.name}</div>
                    {product.description && (
                      <div className="text-sm text-gray-500 truncate max-w-xs">
                        {product.description}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {product.price.toLocaleString('vi-VN')} ₫
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {product.stock || 0}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {product.tags.slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => handleOpenModal(product)}
                      className="text-green-600 hover:text-green-900 mr-4"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => handleDelete(product.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {products.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              Chưa có sản phẩm nào. Hãy thêm sản phẩm đầu tiên!
            </div>
          )}
        </div>
        )}

        {activeTab === 'orders' && (
          <div className="bg-white shadow rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Mã đơn
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Khách hàng
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    SĐT
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Địa chỉ
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tổng tiền
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Trạng thái
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      #{order.id}
                      <div className="text-xs text-gray-500">
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleString('vi-VN')
                          : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {order.shippingName || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {order.shippingPhone || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 max-w-xs">
                      <div className="line-clamp-2">
                        {order.shippingAddress || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {order.totalAmount
                        ? order.totalAmount.toLocaleString('vi-VN') + ' ₫'
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      <select
                        value={order.status || 'pending'}
                        onChange={(e) =>
                          handleUpdateOrderStatus(order.id, e.target.value)
                        }
                        className="border border-gray-300 rounded px-2 py-1 text-sm"
                      >
                        <option value="pending">Chờ xử lý</option>
                        <option value="processing">Đang chuẩn bị</option>
                        <option value="completed">Hoàn thành</option>
                        <option value="cancelled">Đã hủy</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-900">
                      <button
                        onClick={() => router.push(`/order/${order.id}`)}
                        className="text-green-600 hover:text-green-900"
                      >
                        Xem chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {orders.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                Chưa có đơn hàng nào.
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal */}
      {showModal && (
        <div 
          className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50"
          onPaste={handlePasteImage}
        >
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {editingProduct ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Tên sản phẩm</label>
                  <input
                    type="text"
                    required
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Hình ảnh sản phẩm
                  </label>
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100 disabled:opacity-50"
                    />
                    {/* Trạng thái đang upload */}
                    {uploadingImage && (
                      <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center gap-2 text-sm text-blue-700">
                          <div className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                          <span className="font-medium">Đang xử lý ảnh...</span>
                        </div>
                        <p className="text-xs text-blue-600 mt-1">Vui lòng đợi trong giây lát</p>
                      </div>
                    )}

                    {/* Preview ảnh mới upload thành công */}
                    {imagePreview && !uploadingImage && (
                      <div className="mt-3 p-4 bg-green-50 border-2 border-green-400 rounded-lg shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">✅</span>
                            <p className="text-sm font-bold text-green-800">
                              Ảnh đã được thêm thành công!
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setImagePreview(null);
                              setFormData((prev) => ({ ...prev, image: '' }));
                            }}
                            className="text-xs text-red-600 hover:text-red-800 font-medium px-2 py-1 hover:bg-red-50 rounded"
                            title="Xóa ảnh này"
                          >
                            ✕ Xóa
                          </button>
                        </div>
                        <div className="relative">
                          <img
                            src={imagePreview}
                            alt="Preview"
                            className="w-full h-56 object-cover rounded-md border-2 border-green-500 shadow-md"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://via.placeholder.com/400x300?text=No+Image';
                            }}
                          />
                          <div className="absolute top-3 right-3 bg-green-500 text-white text-xs px-3 py-1 rounded-full font-bold shadow-lg">
                            MỚI
                          </div>
                        </div>
                        <p className="text-xs text-green-700 mt-3 flex items-center gap-1">
                          <span>📸</span>
                          <span>Ảnh này sẽ được lưu khi bạn nhấn "{editingProduct ? 'Cập nhật' : 'Thêm'}"</span>
                        </p>
                      </div>
                    )}

                    {/* Hiển thị ảnh hiện tại (khi edit sản phẩm) */}
                    {!imagePreview && formData.image && !uploadingImage && (
                      <div className="mt-3 p-4 bg-gray-50 border border-gray-300 rounded-lg">
                        <p className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                          <span>📷</span>
                          <span>Ảnh hiện tại của sản phẩm:</span>
                        </p>
                        <img
                          src={formData.image}
                          alt="Current"
                          className="w-full h-56 object-cover rounded-md border border-gray-400 shadow-sm"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://via.placeholder.com/400x300?text=No+Image';
                          }}
                        />
                        <p className="text-xs text-gray-600 mt-3 flex items-center gap-1">
                          <span>💡</span>
                          <span>Upload ảnh mới để thay thế ảnh này</span>
                        </p>
                      </div>
                    )}

                    {/* Cảnh báo chưa có ảnh */}
                    {!imagePreview && !formData.image && !uploadingImage && (
                      <div className="mt-3 p-4 bg-yellow-50 border border-yellow-300 rounded-lg text-center">
                        <p className="text-sm text-yellow-800 font-medium flex items-center justify-center gap-2">
                          <span>⚠️</span>
                          <span>Chưa có ảnh. Vui lòng upload ảnh cho sản phẩm</span>
                        </p>
                      </div>
                    )}
                    <p className="text-xs text-gray-500">
                      Ảnh sẽ tự động được resize về tối đa 800px và chuyển sang định dạng WebP
                    </p>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Giá (₫)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1000"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Tags (phân cách bằng dấu phẩy)
                  </label>
                  <input
                    type="text"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    placeholder="Rau củ, Salad, Tươi"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Mô tả</label>
                  <textarea
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Tồn kho</label>
                  <input
                    type="number"
                    required
                    min="0"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Loại đơn vị</label>
                  <select
                    required
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.unit_type}
                    onChange={(e) => setFormData({ ...formData, unit_type: e.target.value as any })}
                  >
                    <option value="piece">Cái (piece)</option>
                    <option value="kg">Kilogram (kg)</option>
                    <option value="gram">Gram (gram)</option>
                    <option value="liter">Lít (liter)</option>
                    <option value="ml">Mililit (ml)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Giá theo đơn vị chuẩn (₫)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1000"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.base_unit_price}
                    onChange={(e) => setFormData({ ...formData, base_unit_price: e.target.value })}
                    placeholder="VD: 50000 (cho 1 kg hoặc 1 lít)"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Giá cho 1 đơn vị chuẩn (1 kg, 1 lít, hoặc 1 cái)
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Danh mục sản phẩm
                  </label>
                  <select
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    <option value="">-- Chọn danh mục --</option>
                    <option value="Rau củ">Rau củ</option>
                    <option value="Thịt">Thịt</option>
                    <option value="Hải sản">Hải sản</option>
                    <option value="Trái cây">Trái cây</option>
                    <option value="Gia vị">Gia vị</option>
                    <option value="Đồ khô">Đồ khô</option>
                    <option value="Đồ uống">Đồ uống</option>
                    <option value="Bánh kẹo">Bánh kẹo</option>
                    <option value="Sữa">Sữa</option>
                    <option value="Khác">Khác</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Danh mục giúp phân loại và đề xuất sản phẩm liên quan
                  </p>
                </div>
                <div className="flex gap-2 pt-4">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                  >
                    {editingProduct ? 'Cập nhật' : 'Thêm'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}







