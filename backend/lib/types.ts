export type UnitType = 'kg' | 'gram' | 'liter' | 'ml' | 'piece';

export interface Product {
  id: number;
  name: string;
  image: string;
  price: number;
  tags: string[];
  description?: string;
  stock?: number;
  unit_type?: UnitType;
  base_unit_price?: number;
  category?: string;
  sub_category?: string;
  calories_per_100g?: number; 
}

export interface CartItem {
  productId: number;
  quantity?: number; // For piece-based items
  weight_value?: number; // For weight-based items
  weight_unit?: UnitType; // 'kg' or 'gram' for weight items
  calculated_price?: number; // Final calculated price
  product?: Product;
}

export interface Recipe {
  title: string;
  used_ingredients: string[];
  additional_ingredients: string[];
  steps: string[];
  time_minutes: number;
  calories_estimate?: number;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'user' | 'admin';
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface OrderItem {
  id?: number;
  orderId?: number;
  productId: number;
  quantity?: number;
  weight_value?: number;
  weight_unit?: UnitType;
  price: number;
  product?: Product;
}

export interface Order {
  id?: number;
  userId?: number;
  sessionId?: string;
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  shippingAddress?: string;
  shippingPhone?: string;
  shippingName?: string;
  createdAt?: string;
  updatedAt?: string;
  items?: OrderItem[];
}

export interface CheckoutRequest {
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  // Thông tin địa chỉ chi tiết (tùy chọn)
  province?: string;
  district?: string;
  ward?: string;
  streetAddress?: string;
  // Tọa độ GPS (tùy chọn)
  latitude?: number;
  longitude?: number;
}

