/**
 * RAG Service - Retrieval-Augmented Generation
 * Lấy thông tin context từ database để cung cấp cho AI model
 */

import { getDbConnection } from './db';
import sql from 'mssql';
import { Product, CartItem } from './types';

export interface RAGContext {
  products?: Product[];
  cartItems?: CartItem[];
  recipes?: any[];
  productInfo?: string;
  cartInfo?: string;
}

/**
 * Tìm kiếm sản phẩm liên quan đến câu hỏi
 */
export async function searchProducts(query: string, limit: number = 5): Promise<Product[]> {
  try {
    const pool = await getDbConnection();
    const searchTerm = `%${query}%`;

    const result = await pool
      .request()
      .input('searchTerm', sql.NVarChar, searchTerm)
      .input('limit', sql.Int, limit)
      .query(`
        SELECT TOP (@limit)
          id, name, image, price, tags, description, stock, 
          unit_type, base_unit_price, category, sub_category, calories_per_100g
        FROM Products
        WHERE 
          name LIKE @searchTerm
          OR description LIKE @searchTerm
          OR tags LIKE @searchTerm
          OR category LIKE @searchTerm
          OR sub_category LIKE @searchTerm
        ORDER BY 
          CASE 
            WHEN name LIKE @searchTerm THEN 1
            WHEN tags LIKE @searchTerm THEN 2
            WHEN description LIKE @searchTerm THEN 3
            ELSE 4
          END
      `);

    return result.recordset.map((row: any) => ({
      id: row.id,
      name: row.name,
      image: row.image || '/placeholder-product.jpg',
      price: parseFloat(row.price),
      tags: row.tags ? row.tags.split(',').map((t: string) => t.trim()) : [],
      description: row.description || '',
      stock: row.stock,
      unit_type: (row.unit_type || 'piece') as any,
      base_unit_price: row.base_unit_price ? parseFloat(row.base_unit_price) : parseFloat(row.price),
      category: row.category || '',
      sub_category: row.sub_category || '',
      calories_per_100g: row.calories_per_100g ? parseFloat(row.calories_per_100g) : undefined,
    }));
  } catch (error) {
    console.error('Error searching products:', error);
    return [];
  }
}

/**
 * Tìm kiếm sản phẩm theo calo (cho người tập gym và giảm cân)
 */
export async function searchProductsByCalories(
  targetCalories?: number,
  isLowCalorie?: boolean, // true cho giảm cân, false cho tăng calo (gym)
  limit: number = 20
): Promise<Product[]> {
  try {
    const pool = await getDbConnection();
    let query = `
      SELECT TOP (@limit)
        id, name, image, price, tags, description, stock, 
        unit_type, base_unit_price, category, sub_category, calories_per_100g
      FROM Products
      WHERE calories_per_100g IS NOT NULL
    `;

    const request = pool.request().input('limit', sql.Int, limit);

    if (isLowCalorie !== undefined) {
      if (isLowCalorie) {
        // Sản phẩm ít calo (giảm cân): < 100 calo/100g
        query += ' AND calories_per_100g < 100';
      } else {
        // Sản phẩm nhiều calo (gym): >= 150 calo/100g
        query += ' AND calories_per_100g >= 150';
      }
    } else if (targetCalories !== undefined) {
      // Tìm sản phẩm có calo gần với target (trong khoảng ±20%)
      const minCal = targetCalories * 0.8;
      const maxCal = targetCalories * 1.2;
      query += ' AND calories_per_100g >= @minCal AND calories_per_100g <= @maxCal';
      request.input('minCal', sql.Decimal(10, 2), minCal);
      request.input('maxCal', sql.Decimal(10, 2), maxCal);
    }

    query += ' ORDER BY calories_per_100g ' + (isLowCalorie ? 'ASC' : 'DESC');

    const result = await request.query(query);

    return result.recordset.map((row: any) => ({
      id: row.id,
      name: row.name,
      image: row.image || '/placeholder-product.jpg',
      price: parseFloat(row.price),
      tags: row.tags ? row.tags.split(',').map((t: string) => t.trim()) : [],
      description: row.description || '',
      stock: row.stock,
      unit_type: (row.unit_type || 'piece') as any,
      base_unit_price: row.base_unit_price ? parseFloat(row.base_unit_price) : parseFloat(row.price),
      category: row.category || '',
      sub_category: row.sub_category || '',
      calories_per_100g: row.calories_per_100g ? parseFloat(row.calories_per_100g) : undefined,
    }));
  } catch (error) {
    console.error('Error searching products by calories:', error);
    return [];
  }
}

/**
 * Tìm kiếm sản phẩm theo giá
 */
export async function searchProductsByPrice(
  minPrice?: number,
  maxPrice?: number,
  limit: number = 10
): Promise<Product[]> {
  try {
    const pool = await getDbConnection();
    let query = `
      SELECT TOP (@limit)
        id, name, image, price, tags, description, stock, 
        unit_type, base_unit_price, category, sub_category
      FROM Products
      WHERE 1=1
    `;

    const request = pool.request().input('limit', sql.Int, limit);

    if (minPrice !== undefined) {
      query += ' AND price >= @minPrice';
      request.input('minPrice', sql.Decimal(10, 2), minPrice);
    }

    if (maxPrice !== undefined) {
      query += ' AND price <= @maxPrice';
      request.input('maxPrice', sql.Decimal(10, 2), maxPrice);
    }

    query += ' ORDER BY price ASC';

    const result = await request.query(query);

    return result.recordset.map((row: any) => ({
      id: row.id,
      name: row.name,
      image: row.image || '/placeholder-product.jpg',
      price: parseFloat(row.price),
      tags: row.tags ? row.tags.split(',').map((t: string) => t.trim()) : [],
      description: row.description || '',
      stock: row.stock,
      unit_type: (row.unit_type || 'piece') as any,
      base_unit_price: row.base_unit_price ? parseFloat(row.base_unit_price) : parseFloat(row.price),
      category: row.category || '',
      sub_category: row.sub_category || '',
      calories_per_100g: row.calories_per_100g ? parseFloat(row.calories_per_100g) : undefined,
    }));
  } catch (error) {
    console.error('Error searching products by price:', error);
    return [];
  }
}

/**
 * Lấy thông tin context từ câu hỏi và cart items
 */
export async function getRAGContext(
  query: string,
  cartItems?: CartItem[]
): Promise<RAGContext> {
  const context: RAGContext = {};
  const lowerQuery = query.toLowerCase();

  // Xây dựng danh sách keyword theo mức độ ưu tiên:
  // 1. Câu hỏi đầy đủ
  // 2. Từ khoá cụ thể (ví dụ: "cá basa", "bò gân")
  // 3. Từ khoá chung (thịt, cá, rau...)
  const keywords: string[] = [];

  // 1. Câu hỏi đầy đủ
  keywords.push(query);

  // 2. Từ khoá cụ thể cho một số pattern thường gặp
  if (lowerQuery.includes('cá basa')) {
    keywords.push('cá basa', 'basa');
  }
  if (lowerQuery.includes('cá hồi')) {
    keywords.push('cá hồi', 'hồi');
  }
  if (lowerQuery.includes('bò gân') || lowerQuery.includes('thịt bò gân')) {
    keywords.push('thịt bò gân', 'bò gân', 'gân bò');
  }
  if (lowerQuery.includes('bò thăn') || lowerQuery.includes('thịt bò thăn')) {
    keywords.push('thịt bò thăn', 'bò thăn');
  }
  if (lowerQuery.includes('bò bắp') || lowerQuery.includes('thịt bò bắp')) {
    keywords.push('thịt bò bắp', 'bò bắp');
  }

  // 3. Từ khoá chung theo nhóm sản phẩm
  if (lowerQuery.includes('thịt bò') || lowerQuery.includes('bo ')) {
    keywords.push('thịt bò', 'bò');
  }
  if (lowerQuery.includes('thịt heo') || lowerQuery.includes('thit heo') || lowerQuery.includes('heo')) {
    keywords.push('thịt heo', 'heo');
  }
  if (lowerQuery.includes('thịt gà') || lowerQuery.includes('thit ga') || lowerQuery.includes('gà')) {
    keywords.push('thịt gà', 'gà');
  }
  if (lowerQuery.includes('cá') || lowerQuery.includes('ca')) {
    keywords.push('cá');
  }
  if (lowerQuery.includes('rau')) {
    keywords.push('rau');
  }
  if (lowerQuery.includes('trái cây') || lowerQuery.includes('hoa quả')) {
    keywords.push('trái cây');
  }
  if (lowerQuery.includes('hải sản') || lowerQuery.includes('hai san')) {
    keywords.push('hải sản');
  }
  if (lowerQuery.includes('trứng') || lowerQuery.includes('trung')) {
    keywords.push('trứng', 'trứng gà', 'trứng vịt');
  }

  // Kiểm tra xem có phải là yêu cầu về calo (tập gym hoặc giảm cân)
  const isCalorieRequest = 
    lowerQuery.includes('calo') ||
    lowerQuery.includes('calories') ||
    lowerQuery.includes('tập gym') ||
    lowerQuery.includes('tap gym') ||
    lowerQuery.includes('gym') ||
    lowerQuery.includes('giảm cân') ||
    lowerQuery.includes('giam can') ||
    lowerQuery.includes('ăn kiêng') ||
    lowerQuery.includes('an kieng') ||
    lowerQuery.includes('diet') ||
    lowerQuery.includes('tăng cân') ||
    lowerQuery.includes('tang can') ||
    lowerQuery.includes('bulk');
  
  // Parse số calo từ query (ví dụ: "2000 calo", "1500 calories")
  let targetCalories: number | undefined;
  let isLowCalorie: boolean | undefined;
  
  if (isCalorieRequest) {
    // Tìm số calo trong query
    const calorieMatch = lowerQuery.match(/(\d+)\s*(?:calo|calories|kcal)/);
    if (calorieMatch) {
      targetCalories = parseInt(calorieMatch[1]);
    }
    
    // Xác định loại yêu cầu
    if (lowerQuery.includes('giảm cân') || lowerQuery.includes('giam can') || lowerQuery.includes('ăn kiêng') || lowerQuery.includes('an kieng') || lowerQuery.includes('diet')) {
      isLowCalorie = true; // Sản phẩm ít calo
    } else if (lowerQuery.includes('tập gym') || lowerQuery.includes('tap gym') || lowerQuery.includes('gym') || lowerQuery.includes('tăng cân') || lowerQuery.includes('tang can') || lowerQuery.includes('bulk')) {
      isLowCalorie = false; // Sản phẩm nhiều calo
    }
  }

  // Kiểm tra xem có phải là menu suggestion hoặc có ảnh (tìm nhiều nguyên liệu)
  const isMenuSuggestion = 
    lowerQuery.includes('đi chợ') ||
    lowerQuery.includes('thực đơn') ||
    lowerQuery.includes('gợi ý món') ||
    lowerQuery.includes('món ăn') ||
    lowerQuery.includes('người ăn') ||
    lowerQuery.includes('số người') ||
    (lowerQuery.includes('người') && (lowerQuery.includes('ăn') || lowerQuery.includes('k')));

  // Kiểm tra xem có phải là query từ ảnh (có nhiều từ khóa nguyên liệu)
  const isImageQuery = 
    lowerQuery.includes('thịt cá rau củ gia vị trái cây') ||
    lowerQuery.includes('làm như thế nào') ||
    lowerQuery.includes('nguyên liệu') ||
    lowerQuery.includes('món này');

  // Nếu là menu suggestion hoặc image query, tìm nhiều loại sản phẩm đa dạng
  if (isMenuSuggestion || isImageQuery) {
    // Xóa keywords cũ và thêm keywords đa dạng
    keywords.length = 0;
    keywords.push('thịt', 'rau', 'cá', 'gia vị', 'trái cây', 'củ quả', 'hải sản');
    
    // Nếu có đề cập đến loại cụ thể, ưu tiên loại đó
    if (lowerQuery.includes('thịt')) {
      keywords.unshift('thịt bò', 'thịt heo', 'thịt gà');
    }
    if (lowerQuery.includes('rau')) {
      keywords.unshift('rau');
    }
    if (lowerQuery.includes('trứng') || lowerQuery.includes('trung')) {
      keywords.unshift('trứng', 'trứng gà');
    }
    if (lowerQuery.includes('cá')) {
      keywords.unshift('cá', 'hải sản');
    }
  } else {
    // Nếu sau tất cả vẫn chưa có keyword chung, thêm mặc định
    if (keywords.length === 1) {
      keywords.push('thịt', 'rau', 'trái cây');
    }
  }

  // Thực hiện search theo thứ tự ưu tiên, tránh trùng sản phẩm
  let products: Product[] = [];
  const seenIds = new Set<number>();

  // Nếu là yêu cầu về calo, tìm sản phẩm theo calo trước
  if (isCalorieRequest) {
    const calorieProducts = await searchProductsByCalories(targetCalories, isLowCalorie, 25);
    for (const p of calorieProducts) {
      if (!seenIds.has(p.id)) {
        products.push(p);
        seenIds.add(p.id);
      }
    }
  }

  // Với menu suggestion hoặc image query, tìm nhiều sản phẩm hơn
  const searchLimit = (isMenuSuggestion || isImageQuery) ? 8 : 5;
  const maxProducts = (isMenuSuggestion || isImageQuery) ? 25 : 8;

  // Nếu chưa đủ sản phẩm hoặc không phải yêu cầu về calo, tìm theo keywords
  if (!isCalorieRequest || products.length < 10) {
    for (const kw of keywords) {
      if (!kw || kw.trim().length === 0) continue;
      const more = await searchProducts(kw.trim(), searchLimit);
      for (const p of more) {
        if (!seenIds.has(p.id)) {
          products.push(p);
          seenIds.add(p.id);
        }
      }
      if (products.length >= maxProducts) break;
    }
  }

  if (products.length > 0) {
    context.products = products;
  }

  // Thêm cart items vào context
  if (cartItems && cartItems.length > 0) {
    context.cartItems = cartItems;
  }

  // Tạo product info string
  if (products.length > 0) {
    context.productInfo = products
      .map(
        (p) =>
          `- ${p.name}: ${p.price.toLocaleString('vi-VN')} ₫/${p.unit_type === 'piece' ? 'cái' : p.unit_type === 'kg' || p.unit_type === 'gram' ? 'kg' : 'chai'}`
          + `${p.calories_per_100g ? ` (${p.calories_per_100g} calo/100g)` : ''}`
          + `${p.tags && p.tags.length > 0 ? ` [tags: ${p.tags.join(', ')}]` : ''}`
          + `${p.category ? ` [category: ${p.category}]` : ''}`
          + `${p.sub_category ? ` [sub_category: ${p.sub_category}]` : ''}`
          + `${p.description ? ` (${p.description})` : ''}`
      )
      .join('\n');
  }

  // Tạo cart info string
  if (cartItems && cartItems.length > 0) {
    context.cartInfo = cartItems
      .map((item) => {
        const product = item.product;
        if (!product) return '';
        const baseInfo = `- ${product.name}${
          item.quantity ? ` (${item.quantity} cái)` : ''
        }${item.weight_value ? ` (${item.weight_value} ${item.weight_unit})` : ''}`;

        const tagsInfo =
          product.tags && product.tags.length > 0
            ? ` [tags: ${product.tags.join(', ')}]`
            : '';
        const categoryInfo = product.category ? ` [category: ${product.category}]` : '';
        const subCategoryInfo = product.sub_category
          ? ` [sub_category: ${product.sub_category}]`
          : '';

        return `${baseInfo}${tagsInfo}${categoryInfo}${subCategoryInfo}`;
      })
      .filter(Boolean)
      .join('\n');
  }

  return context;
}

/**
 * Phân tích intent của câu hỏi
 */
export function analyzeIntent(query: string): {
  type: 'product_info' | 'price' | 'recipe' | 'menu_suggestion' | 'cart' | 'general';
  keywords: string[];
} {
  const lowerQuery = query.toLowerCase();
  const keywords: string[] = [];

  // Product info queries
  if (
    lowerQuery.includes('giá') ||
    lowerQuery.includes('giá cả') ||
    lowerQuery.includes('bao nhiêu tiền') ||
    lowerQuery.includes('giá bán')
  ) {
    keywords.push('price');
    return { type: 'price', keywords };
  }

  // Recipe queries
  if (
    lowerQuery.includes('nấu') ||
    lowerQuery.includes('công thức') ||
    lowerQuery.includes('món ăn') ||
    lowerQuery.includes('làm món') ||
    lowerQuery.includes('chế biến')
  ) {
    keywords.push('recipe');
    return { type: 'recipe', keywords };
  }

  // Menu suggestion queries
  if (
    lowerQuery.includes('thực đơn') ||
    lowerQuery.includes('gợi ý') ||
    lowerQuery.includes('món gì') ||
    lowerQuery.includes('ăn gì') ||
    lowerQuery.includes('số người') ||
    lowerQuery.includes('mức tiền') ||
    lowerQuery.includes('khẩu vị')
  ) {
    keywords.push('menu');
    return { type: 'menu_suggestion', keywords };
  }

  // Cart queries
  if (
    lowerQuery.includes('giỏ hàng') ||
    lowerQuery.includes('đã mua') ||
    lowerQuery.includes('đã thêm')
  ) {
    keywords.push('cart');
    return { type: 'cart', keywords };
  }

  // Product info (default)
  return { type: 'product_info', keywords };
}

