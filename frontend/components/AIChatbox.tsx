'use client';

import { useState, useEffect, useRef } from 'react';
import { CartItem, Recipe, Product, UnitType } from '@/lib/types';

interface AIChatboxProps {
  cartItems: CartItem[];
  onCartUpdate?: () => void; // Callback để refresh cart khi có thay đổi
}

type ChatMessageWithProducts = {
  role: 'user' | 'assistant';
  content: string;
  image?: string; // Base64 image data
  products?: Product[];
  suggestedWeightRatio?: number; // phần của 1 đơn vị (ví dụ 0.5 kg)
  suggestedWeightLabel?: string; // text hiển thị (ví dụ "500 g" hoặc "0.5 kg")
  productWeightMap?: Record<number, { ratio: number; label: string; unit: string }>; // Object productId -> weight info
};

export default function AIChatbox({ cartItems, onCartUpdate }: AIChatboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'recipes'>('recipes');
  const [messages, setMessages] = useState<ChatMessageWithProducts[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loadingRecipes, setLoadingRecipes] = useState(false);
  const [addingProductId, setAddingProductId] = useState<number | null>(null);
  const [addedProductId, setAddedProductId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Thêm state để hiển thị log hành động giỏ hàng (tuỳ chọn, chỉ để user thấy)
  const [cartActionMessage, setCartActionMessage] = useState<string | null>(null);
  
  // State để track các nguyên liệu đã thêm vào giỏ hàng (key: ingredient name, value: product id)
  const [addedIngredients, setAddedIngredients] = useState<Record<string, number>>({});
  const [addingIngredient, setAddingIngredient] = useState<string | null>(null);

  // User key để lưu history theo tài khoản
  const [userKey, setUserKey] = useState<string | null>(null);

  // Lấy thông tin user hiện tại để tạo key lưu history
  useEffect(() => {
    let cancelled = false;
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me', { method: 'GET' });
        if (!res.ok) {
          if (!cancelled) setUserKey('guest');
          return;
        }
        const data = await res.json();
        const id = data?.user?.id || data?.id;
        if (!cancelled) {
          setUserKey(id ? `user_${id}` : 'guest');
        }
      } catch {
        if (!cancelled) setUserKey('guest');
      }
    };
    fetchUser();
    return () => {
      cancelled = true;
    };
  }, []);

  // Hàm giới hạn số lượng messages còn 5 đoạn hội thoại (10 messages)
  const limitMessages = (msgs: ChatMessageWithProducts[]): ChatMessageWithProducts[] => {
    const MAX_CONVERSATIONS = 5; // 5 đoạn hội thoại
    const MAX_MESSAGES = MAX_CONVERSATIONS * 2; // Mỗi đoạn = 1 user + 1 assistant = 2 messages
    
    if (msgs.length <= MAX_MESSAGES) {
      return msgs;
    }
    
    // Giữ lại MAX_MESSAGES messages cuối cùng
    return msgs.slice(-MAX_MESSAGES);
  };

  // Load history từ localStorage khi đã có userKey
  useEffect(() => {
    if (!userKey) return;
    try {
      const key = `ai_chat_history_${userKey}`;
      const stored = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
      if (stored) {
        const parsed = JSON.parse(stored) as ChatMessageWithProducts[];
        if (Array.isArray(parsed)) {
          // Giới hạn messages khi load
          const limited = limitMessages(parsed);
          setMessages(limited);
          // Cập nhật lại localStorage với messages đã giới hạn
          if (limited.length < parsed.length && typeof window !== 'undefined') {
            localStorage.setItem(key, JSON.stringify(limited));
          }
        }
      }
    } catch (err) {
      console.error('Error loading chat history:', err);
    }
  }, [userKey]);

  // Lưu history mỗi khi messages thay đổi (đã giới hạn)
  useEffect(() => {
    if (!userKey) return;
    try {
      const key = `ai_chat_history_${userKey}`;
      if (typeof window !== 'undefined') {
        // Giới hạn messages trước khi lưu
        const limited = limitMessages(messages);
        localStorage.setItem(key, JSON.stringify(limited));
      }
    } catch (err) {
      console.error('Error saving chat history:', err);
    }
  }, [messages, userKey]);

  // Tạo map từ tên sản phẩm -> product trong cart hiện tại
  const buildProductNameMap = () => {
    const map = new Map<string, CartItem['product']>();
    cartItems.forEach((item) => {
      if (item.product?.name) {
        map.set(item.product.name.toLowerCase(), item.product);
      }
    });
    return map;
  };

  // Nhận diện loại sản phẩm từ câu hỏi (mở rộng cho tất cả loại: thịt, cá, rau, củ, quả...)
  const detectProductTypeFromMessage = (text: string): string | null => {
    const lower = text.toLowerCase();
    // Thịt
    if (lower.includes('bò') || lower.includes(' bo ')) return 'bo';
    if (lower.includes('heo') || lower.includes('lợn') || lower.includes(' lon ')) return 'heo';
    if (lower.includes('gà') || lower.includes(' ga ')) return 'ga';
    // Cá, hải sản
    if (lower.includes('cá') || lower.includes(' ca ')) return 'ca';
    if (lower.includes('hải sản') || lower.includes('hai san')) return 'ca';
    // Rau
    if (lower.includes('rau')) return 'rau';
    // Củ
    if (lower.includes('củ') || lower.includes(' cu ')) return 'cu';
    // Trái cây
    if (lower.includes('trái cây') || lower.includes('trai cay') || lower.includes('hoa quả') || lower.includes('hoa qua')) return 'traicay';
    // Gia vị
    if (lower.includes('gia vị') || lower.includes('gia vi') || lower.includes('nước chấm') || lower.includes('nuoc cham')) return 'giavi';
    // Gạo, bột
    if (lower.includes('gạo') || lower.includes('gao') || lower.includes('bột') || lower.includes('bot')) return 'gaobot';
    return null;
  };

  // Nhận diện loại sản phẩm từ product (mở rộng cho tất cả loại)
  const detectProductTypeFromProduct = (product: Product): string | null => {
    const name = (product.name || '').toLowerCase();
    const category = (product.category || '').toLowerCase();
    const sub = (product.sub_category || '').toLowerCase();
    const tags = (product.tags || []).join(' ').toLowerCase();
    const text = `${name} ${category} ${sub} ${tags}`;

    // QUAN TRỌNG: Check "rau" TRƯỚC "cá" để tránh nhầm "rau diếp cá" thành "cá"
    // Rau (ưu tiên cao nhất vì có thể chứa từ "cá" như "rau diếp cá")
    if (text.includes('rau')) return 'rau';
    
    // Thịt
    if (text.includes('bò') || text.includes(' bo ')) return 'bo';
    if (text.includes('heo') || text.includes('lợn') || text.includes(' lon ')) return 'heo';
    if (text.includes('gà') || text.includes(' ga ')) return 'ga';
    
    // Cá, hải sản (sau rau để tránh nhầm)
    // Chỉ match "cá" nếu KHÔNG phải là rau (đã check ở trên)
    if (text.includes('cá') || text.includes(' ca ') || text.includes('hải sản') || text.includes('hai san')) {
      // Double check: nếu tên có "rau" thì không phải cá
      if (!name.includes('rau')) return 'ca';
    }
    
    // Củ
    if (text.includes('củ') || text.includes(' cu ')) return 'cu';
    // Trái cây
    if (text.includes('trái cây') || text.includes('trai cay') || text.includes('hoa quả') || text.includes('hoa qua')) return 'traicay';
    // Gia vị
    if (text.includes('gia vị') || text.includes('gia vi') || text.includes('nước chấm') || text.includes('nuoc cham')) return 'giavi';
    // Gạo, bột
    if (text.includes('gạo') || text.includes('gao') || text.includes('bột') || text.includes('bot')) return 'gaobot';
    return null;
  };

  // Chọn sản phẩm phù hợp nhất với câu hỏi dựa trên tên + loại sản phẩm
  const selectBestProductForMessage = (
    message: string,
    products: Product[]
  ): Product[] => {
    if (!message || !products || products.length === 0) return [];

    const lowerMsg = message.toLowerCase();
    
    // Kiểm tra xem có phải là menu suggestion không (ví dụ: "đi chợ cho 2 người", "thực đơn", "gợi ý món")
    const isMenuSuggestion = 
      lowerMsg.includes('đi chợ') ||
      lowerMsg.includes('thực đơn') ||
      lowerMsg.includes('gợi ý món') ||
      lowerMsg.includes('món ăn') ||
      lowerMsg.includes('người ăn') ||
      lowerMsg.includes('số người') ||
      (lowerMsg.includes('người') && (lowerMsg.includes('ăn') || lowerMsg.includes('k')));

    // Nếu là menu suggestion, trả về nhiều sản phẩm đa dạng (thịt, rau, gia vị...)
    if (isMenuSuggestion) {
      const result: Product[] = [];
      const seenIds = new Set<number>();
      const seenTypes = new Set<string>();

      // Ưu tiên các loại sản phẩm cần thiết cho menu
      const priorityTypes = ['bo', 'heo', 'ga', 'ca', 'rau', 'cu', 'giavi'];
      
      // Tìm sản phẩm từ mỗi loại
      for (const type of priorityTypes) {
        if (result.length >= 12) break; // Giới hạn tối đa 12 sản phẩm
        
        const typeProducts = products.filter(
          (p) => detectProductTypeFromProduct(p) === type && !seenIds.has(p.id)
        );
        
        if (typeProducts.length > 0) {
          // Lấy 1-2 sản phẩm từ mỗi loại
          const count = type === 'rau' || type === 'cu' ? 2 : 1;
          const selected = typeProducts.slice(0, count);
          
          for (const p of selected) {
            result.push(p);
            seenIds.add(p.id);
            seenTypes.add(type);
          }
        }
      }

      // Nếu chưa đủ, thêm các sản phẩm khác
      if (result.length < 8) {
        for (const p of products) {
          if (seenIds.has(p.id)) continue;
          result.push(p);
          seenIds.add(p.id);
          if (result.length >= 12) break;
        }
      }

      return result;
    }

    // Logic cũ cho câu hỏi cụ thể về 1 sản phẩm
    const productType = detectProductTypeFromMessage(lowerMsg);

    // Tìm từ khóa cụ thể sau loại sản phẩm (ví dụ: "basa" sau "cá", "thăn" sau "bò", "muống" sau "rau")
    let specificKeyword: string | null = null;
    
    // Pattern cho các loại sản phẩm: "loại + từ khóa cụ thể"
    const patterns = [
      { type: 'ca', regex: /cá\s+([a-zA-ZÀ-ỹ]+)/i },
      { type: 'bo', regex: /bò\s+([a-zA-ZÀ-ỹ]+)/i },
      { type: 'heo', regex: /heo\s+([a-zA-ZÀ-ỹ]+)/i },
      { type: 'ga', regex: /gà\s+([a-zA-ZÀ-ỹ]+)/i },
      { type: 'rau', regex: /rau\s+([a-zA-ZÀ-ỹ]+)/i },
      { type: 'cu', regex: /củ\s+([a-zA-ZÀ-ỹ]+)/i },
      { type: 'traicay', regex: /(?:trái cây|trai cay|hoa quả|hoa qua)\s+([a-zA-ZÀ-ỹ]+)/i },
    ];

    for (const { type, regex } of patterns) {
      if (productType === type) {
        const m = lowerMsg.match(regex);
        if (m && m[1]) {
          specificKeyword = m[1].trim();
          break;
        }
      }
    }

    // Nếu không match pattern trên, thử tìm từ khóa đơn lẻ (ví dụ: "cà rốt", "rau muống")
    if (!specificKeyword) {
      // Tìm các từ khóa phổ biến trong tên sản phẩm
      const commonKeywords = [
        'basa', 'hồi', 'thăn', 'gân', 'ba chỉ', 'nạc', 'xay', 'sườn',
        'muống', 'cải', 'ngót', 'dền', 'rốt', 'khoai', 'tỏi', 'hành',
        'chuối', 'táo', 'cam', 'ổi', 'mít', 'dừa'
      ];
      
      for (const kw of commonKeywords) {
        if (lowerMsg.includes(kw)) {
          specificKeyword = kw;
          break;
        }
      }
    }

    // Tách từ, bỏ số và đơn vị
    const tokens = lowerMsg
      .replace(/[,./]/g, ' ')
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(
        (t) =>
          t.length > 1 &&
          !/^\d+(\.\d+)?$/.test(t) && // bỏ số
          !['kg', 'g', 'gram', 'gr', 'l', 'ml', 'lit', 'liter', 'ký', 'kí'].includes(
            t
          )
      );

    // Nếu user nói rõ loại sản phẩm thì chỉ giữ sản phẩm đúng loại đó
    let candidateProducts: Product[] = products;
    if (productType) {
      const filtered = products.filter(
        (p) => detectProductTypeFromProduct(p) === productType
      );
      if (filtered.length > 0) {
        candidateProducts = filtered;
      } else {
        // Không có sản phẩm đúng loại -> không hiển thị card sai loại
        return [];
      }
    }

    let best: Product | null = null;
    let bestScore = -1;

    candidateProducts.forEach((p) => {
      const name = (p.name || '').toLowerCase();
      const sub = (p.sub_category || '').toLowerCase();
      let score = 0;

      // Nếu có từ khoá cụ thể (vd: "basa") thì yêu cầu tên chứa từ này mới được tính điểm
      if (specificKeyword && !name.includes(specificKeyword)) {
        return;
      }

      tokens.forEach((tok) => {
        if (name.includes(tok)) score += 1;
        if (sub.includes(tok)) score += 0.5;
      });

      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    });

    if (best) return [best];

    // Nếu có specificKeyword mà không tìm thấy sản phẩm khớp -> không hiển thị card sai
    if (specificKeyword) {
      return [];
    }

    return [candidateProducts[0]];
  };

  // Parse khối lượng từ câu hỏi, ví dụ: "500g", "0.5 kg", "1 kg"
  const parseWeightFromMessage = (text: string) => {
    if (!text) return null;
    const lower = text.toLowerCase().replace(',', '.');
    const regex =
      /(\d+(?:\.\d+)?)\s*(kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter)/i;
    const match = lower.match(regex);
    if (!match) return null;

    const value = parseFloat(match[1]);
    if (!value || Number.isNaN(value)) return null;

    const unit = match[2];
    // Ta convert về "tỉ lệ" của 1 đơn vị chuẩn (kg hoặc lít)
    let ratio = value;
    let label = '';

    if (unit.startsWith('g') || unit === 'gr') {
      // gram -> phần của 1 kg
      ratio = value / 1000;
      label = `${value} g`;
    } else if (unit.startsWith('kg') || unit.startsWith('k')) {
      ratio = value;
      label = `${value} kg`;
    } else if (unit === 'ml' || unit.startsWith('mil')) {
      ratio = value / 1000;
      label = `${value} ml`;
    } else {
      // lít
      ratio = value;
      label = `${value} l`;
    }

    if (ratio <= 0) return null;
    return { ratio, label };
  };

  // Parse tên sản phẩm và khối lượng từ AI response
  // Trả về map: productName (lowercase) -> { weight, unit, label }
  const parseProductsFromAIResponse = (aiResponse: string): Map<string, { weight: number; unit: string; label: string }> => {
    const result = new Map<string, { weight: number; unit: string; label: string }>();
    if (!aiResponse) return result;

    // Tìm phần "Danh sách mua:" hoặc "Nguyên liệu chính (thẻ sản phẩm):" để ưu tiên parse trong phần đó
    // Cải thiện regex để capture tốt hơn, bao gồm cả dấu * và •
    const listMatch = aiResponse.match(/(?:Danh sách mua|Danh sách mua sắm|Danh sách|Nguyên liệu chính \(thẻ sản phẩm\)|Nguyên liệu chính|Nguyên liệu|Mua sắm)[:：]\s*([\s\S]*?)(?:\n\n|\n\*\s*\*\*|```|Tổng chi phí|Tổng|$)/i);
    const listSection = listMatch ? listMatch[1] : null;
    
    // Nếu có phần "Danh sách mua sắm", parse trong đó trước
    // Sau đó parse toàn bộ response để tìm các sản phẩm khác được đề cập
    const textToParse = listSection || aiResponse;

    // Pattern 1: "Tên sản phẩm – khối lượng – giá" (format phổ biến nhất)
    // Ví dụ: "Thịt heo ba chỉ – 250g – 30.000 ₫"
    // Ví dụ: "Rau cải xanh – 1 bó – 18.000 ₫"
    // Ví dụ: "Hành lá, ớt – một ít – 5.000 ₫"
    const pattern1 = /([a-zA-ZÀ-ỹ\s,]+?)\s*[–—\-]\s*(\d+(?:\.\d+)?|một\s*ít|ít|vài)\s*(bó|kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter|cái|quả|trái|con|miếng|gói|chai|lon|hộp|túi|bịch)\s*[–—\-]/gi;
    
    // Pattern 2: "• Tên sản phẩm – khối lượng" hoặc "* Tên sản phẩm – khối lượng" (có thể có giá sau)
    const pattern2 = /[•\*]\s*([a-zA-ZÀ-ỹ\s,]+?)\s*[–—\-]\s*(\d+(?:\.\d+)?|một\s*ít|ít|vài)\s*(bó|kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter|cái|quả|trái|con|miếng|gói|chai|lon|hộp|túi|bịch)(?:\s*[–—\-]|\s*–|\s*$)/gi;
    
    // Pattern 2b: "• Tên sản phẩm – khối lượng – giá" (format đầy đủ)
    const pattern2b = /[•\*]\s*([a-zA-ZÀ-ỹ\s,]+?)\s*[–—\-]\s*(\d+(?:\.\d+)?|một\s*ít|ít|vài)\s*(bó|kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter|cái|quả|trái|con|miếng|gói|chai|lon|hộp|túi|bịch)\s*[–—\-]/gi;
    
    // Pattern 3: "khối lượng + tên sản phẩm" (fallback)
    const pattern3 = /(\d+(?:\.\d+)?)\s*(kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter)\s+([a-zA-ZÀ-ỹ\s]{2,30})/gi;
    
    // Pattern 4: "tên sản phẩm + khối lượng" (fallback)
    const pattern4 = /([a-zA-ZÀ-ỹ\s]{2,30})\s+(\d+(?:\.\d+)?)\s*(kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter)/gi;
    
    // Pattern 6: Chỉ có tên nguyên liệu (không có khối lượng) - dùng cho "Nguyên liệu chính"
    // Ví dụ: "* Thịt heo ba chỉ", "• Muối", "* Rau diếp cá"
    const pattern6 = /[•\*]\s*([a-zA-ZÀ-ỹ\s]{2,50}?)(?:\s*[–—\-]|\s*$|\n|,|\.)/gi;

    const patterns = [pattern1, pattern2b, pattern2, pattern3, pattern4, pattern6];
    
    // Nếu không tìm thấy trong "Danh sách mua sắm", parse toàn bộ response để tìm các sản phẩm được đề cập
    if (!listSection) {
      // Pattern bổ sung: Tìm các sản phẩm được đề cập trong mô tả món ăn
      // Ví dụ: "Thịt bò 200g", "Trứng gà 3 quả", "Cà chua 500g"
      const pattern5 = /([a-zA-ZÀ-ỹ\s]{2,30}?)\s+(\d+(?:\.\d+)?)\s*(bó|kg|kilogram|ký|kilo|g|gram|gr|l|lit|liter|ml|mililiter|cái|quả|trái|con|miếng|gói|chai|lon|hộp|túi|bịch)(?:\s|$|,|\.|–|—|-)/gi;
      patterns.push(pattern5);
    }

    for (let patternIndex = 0; patternIndex < patterns.length; patternIndex++) {
      const pattern = patterns[patternIndex];
      const isPattern6 = patternIndex === patterns.length - 1; // Pattern cuối cùng là pattern6
      let match;
      while ((match = pattern.exec(textToParse)) !== null) {
        let weightValue: number;
        let unit: string;
        let productName: string;

        if (isPattern6) {
          // Pattern 6: chỉ có tên, không có khối lượng
          productName = match[1].trim();
          weightValue = 1; // Mặc định
          unit = 'cái'; // Mặc định cho sản phẩm không có đơn vị rõ ràng
        } else if (match[1] && /^\d/.test(match[1])) {
          // Pattern 3: khối lượng trước, tên sau
          weightValue = parseFloat(match[1]);
          unit = match[2].toLowerCase();
          productName = match[3].trim();
        } else {
          // Pattern 1, 2, 4: tên trước, khối lượng sau
          productName = match[1].trim();
          
          if (!match[2] || match[2].trim() === '') {
            // Không có khối lượng, dùng mặc định
            weightValue = 1;
            unit = 'cái';
          } else {
            const weightStr = match[2].toLowerCase().trim();
            
            // Xử lý trường hợp "một ít", "ít", "vài"
            if (weightStr.includes('ít') || weightStr.includes('vài') || weightStr === 'một ít') {
              weightValue = 1; // Mặc định 1 cho "một ít"
              unit = match[3] ? match[3].toLowerCase() : 'cái';
            } else {
              weightValue = parseFloat(weightStr);
              unit = match[3] ? match[3].toLowerCase() : 'cái';
            }
          }
        }

        // Làm sạch tên sản phẩm
        productName = productName.replace(/[:\-–—•\*]/g, '').trim();

        // Xử lý tên sản phẩm có dấu phẩy (ví dụ: "Hành lá, ớt" -> tách thành 2 sản phẩm)
        if (productName.includes(',')) {
          const products = productName.split(',').map(p => p.trim()).filter(p => p.length > 0);
          for (const singleProduct of products) {
            if (singleProduct.length >= 2) {
              const nameKey = singleProduct.toLowerCase().trim();
              if (!result.has(nameKey)) {
                result.set(nameKey, { 
                  weight: weightValue || 1, 
                  unit: unit === 'bó' || unit === 'cái' || unit === 'quả' || unit === 'trái' || unit === 'con' || unit === 'miếng' || unit === 'gói' || unit === 'chai' || unit === 'lon' || unit === 'hộp' || unit === 'túi' || unit === 'bịch' ? 'piece' : unit.startsWith('g') ? 'gram' : unit.startsWith('kg') || unit.startsWith('k') ? 'kg' : unit.startsWith('ml') || unit.startsWith('mil') ? 'ml' : 'liter', 
                  label: weightValue ? `${weightValue} ${unit}` : '1 cái'
                });
              }
            }
          }
          continue; // Bỏ qua xử lý tiếp theo cho sản phẩm đã tách
        }

        // Cho phép cả trường hợp không có weightValue (pattern6)
        if (productName && productName.length >= 2) {
          // Nếu không có weightValue, dùng mặc định
          if (!weightValue || Number.isNaN(weightValue)) {
            weightValue = 1;
            unit = unit || 'cái';
          }
          // Convert về kg hoặc lít
          let ratio = weightValue;
          let label = '';

          // Xử lý đơn vị đặc biệt
          if (unit === 'bó' || unit === 'cái' || unit === 'quả' || unit === 'trái' || unit === 'con' || unit === 'miếng' || unit === 'gói' || unit === 'chai' || unit === 'lon' || unit === 'hộp' || unit === 'túi' || unit === 'bịch') {
            // Sản phẩm bán theo cái/bó, không cần convert
            ratio = weightValue;
            label = `${weightValue} ${unit}`;
          } else if (unit.startsWith('g') || unit === 'gr') {
            ratio = weightValue / 1000;
            label = `${weightValue} g`;
          } else if (unit.startsWith('kg') || unit.startsWith('k')) {
            ratio = weightValue;
            label = `${weightValue} kg`;
          } else if (unit === 'ml' || unit.startsWith('mil')) {
            ratio = weightValue / 1000;
            label = `${weightValue} ml`;
          } else {
            ratio = weightValue;
            label = `${weightValue} l`;
          }

          const nameKey = productName.toLowerCase().trim();
          // Chỉ lưu nếu chưa có (ưu tiên lần đầu tiên tìm thấy)
          if (!result.has(nameKey)) {
            result.set(nameKey, { 
              weight: ratio, 
              unit: unit === 'bó' || unit === 'cái' || unit === 'quả' || unit === 'trái' || unit === 'con' || unit === 'miếng' || unit === 'gói' || unit === 'chai' || unit === 'lon' || unit === 'hộp' || unit === 'túi' || unit === 'bịch' ? 'piece' : unit.startsWith('g') ? 'gram' : unit.startsWith('kg') || unit.startsWith('k') ? 'kg' : unit.startsWith('ml') || unit.startsWith('mil') ? 'ml' : 'liter', 
              label 
            });
          }
        }
      }
    }

    return result;
  };

  // Phát hiện khi người dùng đồng ý mua
  const detectPurchaseIntent = (message: string): boolean => {
    const lowerMsg = message.toLowerCase().trim();
    
    // Chỉ chấp nhận các từ khóa rõ ràng về đồng ý mua (loại bỏ các từ quá rộng)
    const purchaseKeywords = [
      'đồng ý',
      'dong y',
      'đồng ý mua',
      'dong y mua',
      'mua luôn',
      'mua ngay',
      'ok mua',
      'oke mua',
      'thêm vào giỏ',
      'them vao gio',
      'thêm hết vào giỏ',
      'them het vao gio',
      'thêm tất cả vào giỏ',
      'them tat ca vao gio',
      'thêm hết',
      'them het',
      'thêm tất cả',
      'them tat ca',
      'add to cart',
      'cho tôi mua',
      'cho toi mua',
      'tôi mua',
      'toi mua',
      'mình mua',
      'minh mua',
      'yes mua',
      'được mua',
      'duoc mua',
    ];
    
    // Kiểm tra xem có từ khóa đồng ý mua không
    const hasPurchaseKeyword = purchaseKeywords.some(keyword => lowerMsg.includes(keyword));
    
    if (!hasPurchaseKeyword) {
      return false;
    }
    
    // Nếu có từ khóa, kiểm tra xem có phải là câu hỏi không
    // Ví dụ: "đi chợ cho 2 người ăn với 100k và có cá basa" - có chữ "có" nhưng không phải đồng ý
    const isQuestion = lowerMsg.includes('?') || 
                      (lowerMsg.includes('cho') && lowerMsg.includes('với')) ||
                      lowerMsg.includes('đi chợ') ||
                      lowerMsg.includes('di cho') ||
                      lowerMsg.includes('muốn') ||
                      lowerMsg.includes('muon') ||
                      lowerMsg.includes('gợi ý') ||
                      lowerMsg.includes('goi y') ||
                      lowerMsg.includes('tư vấn') ||
                      lowerMsg.includes('tu van');
    
    if (isQuestion) {
      return false; // Không phải đồng ý mua
    }
    
    // Nếu message quá dài (> 50 ký tự) và không phải là câu đồng ý rõ ràng, không match
    // Trừ khi có từ khóa rõ ràng như "thêm vào giỏ", "thêm hết", "mua luôn"
    const isLongMessage = lowerMsg.length > 50;
    const hasExplicitKeyword = lowerMsg.includes('thêm vào giỏ') ||
                               lowerMsg.includes('them vao gio') ||
                               lowerMsg.includes('thêm hết') ||
                               lowerMsg.includes('them het') ||
                               lowerMsg.includes('thêm tất cả') ||
                               lowerMsg.includes('them tat ca') ||
                               lowerMsg.includes('mua luôn') ||
                               lowerMsg.includes('mua ngay') ||
                               lowerMsg.includes('đồng ý mua') ||
                               lowerMsg.includes('dong y mua');
    
    if (isLongMessage && !hasExplicitKeyword) {
      return false; // Message dài nhưng không có từ khóa rõ ràng
    }
    
    return true;
  };

  // Thêm tất cả sản phẩm đã đề xuất vào giỏ hàng
  const addSuggestedProductsToCart = async (
    products: Product[],
    productWeightMap?: Record<number, { ratio: number; label: string; unit: string }>
  ): Promise<string[]> => {
    const addedItems: string[] = [];
    
    for (const product of products) {
      try {
        const isPiece = !product.unit_type || product.unit_type === 'piece';
        const body: any = {
          productId: product.id,
        };

        // Ưu tiên dùng khối lượng từ productWeightMap (parse từ AI response)
        const productWeight = productWeightMap?.[product.id];

        if (productWeight && productWeight.unit === 'piece') {
          // Sản phẩm bán theo bó/cái/quả, dùng quantity
          body.quantity = Math.max(1, Math.round(productWeight.ratio));
        } else if (isPiece) {
          // Sản phẩm piece nhưng không có productWeight
          body.quantity = 1;
        } else {
          // Sản phẩm bán theo kg/lít
          let ratio = 0.5;
          let weightUnit: UnitType = product.unit_type || 'kg';

          if (productWeight) {
            ratio = productWeight.ratio;
            // Xác định unit từ productWeight.unit
            if (productWeight.unit === 'gram') {
              weightUnit = 'gram';
              ratio = productWeight.ratio * 1000; // convert kg->gram nếu parse trả về kg ratio
            } else if (productWeight.unit === 'kg') {
              weightUnit = 'kg';
            } else if (productWeight.unit === 'ml') {
              weightUnit = 'ml';
              ratio = productWeight.ratio * 1000; // convert l->ml
            } else if (productWeight.unit === 'liter') {
              weightUnit = 'liter';
            }
          }

          body.quantity = 0;
          body.weight_unit = weightUnit;
          body.weight_value = ratio;
        }

        const res = await fetch('/api/cart', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        if (res.ok) {
          addedItems.push(product.name);
        } else {
          console.error('Failed to add product to cart:', product.name, await res.text());
        }
      } catch (err) {
        console.error('Error adding product to cart:', product.name, err);
      }
    }

    // Refresh cart trong component cha nếu có sản phẩm được thêm
    if (addedItems.length > 0 && onCartUpdate) {
      onCartUpdate();
    }
    
    return addedItems;
  };

  // Hàm xử lý JSON cart_actions từ chatbot và gọi /api/cart
  const handleCartActionsFromAI = async (rawResponse: string) => {
    try {
      // Tìm đoạn JSON trong chuỗi trả lời
      const firstBrace = rawResponse.indexOf('{');
      const lastBrace = rawResponse.lastIndexOf('}');
      if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
        return null;
      }

      const jsonText = rawResponse.slice(firstBrace, lastBrace + 1);
      const parsed = JSON.parse(jsonText);

      if (!parsed || !Array.isArray(parsed.cart_actions)) {
        return null;
      }

      const productMap = buildProductNameMap();
      const addedItems: string[] = [];

      for (const action of parsed.cart_actions) {
        if (!action || typeof action.product_name !== 'string') continue;

        const nameKey = action.product_name.toLowerCase().trim();
        const product = productMap.get(nameKey);
        if (!product) {
          // Nếu không tìm thấy trong giỏ hiện tại, bỏ qua (có thể nâng cấp sau bằng call search API)
          continue;
        }

        const isPiece = !product.unit_type || product.unit_type === 'piece';

        const body: any = {
          productId: product.id,
        };

        if (isPiece) {
          body.quantity =
            typeof action.quantity === 'number' && action.quantity > 0
              ? action.quantity
              : 1;
        } else {
          const weightValue =
            typeof action.weight_value === 'number' && action.weight_value > 0
              ? action.weight_value
              : 0.5;
          const weightUnit =
            typeof action.weight_unit === 'string' && action.weight_unit
              ? action.weight_unit
              : product.unit_type;

          body.quantity = 0;
          body.weight_value = weightValue;
          body.weight_unit = weightUnit;
        }

        try {
          const res = await fetch('/api/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });

          if (res.ok) {
            addedItems.push(product.name);
          } else {
            console.error('Failed to add item from AI cart action', await res.text());
          }
        } catch (err) {
          console.error('Error calling /api/cart from AI cart action', err);
        }
      }

      if (addedItems.length > 0) {
        setCartActionMessage(
          `Đã thêm vào giỏ: ${addedItems.join(', ')} (từ gợi ý của trợ lý AI).`
        );
        // Refresh cart trong component cha
        if (onCartUpdate) {
          onCartUpdate();
        }
      }

      return parsed;
    } catch (err) {
      console.error('Error parsing AI cart_actions JSON:', err);
      return null;
    }
  };

  const fetchRecipes = async (ingredients: string[]) => {
    setLoadingRecipes(true);
    try {
      const response = await fetch('/api/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ingredients }),
      });

      if (response.ok) {
        const data = await response.json();
        setRecipes(data.recipes || []);
      } else {
        console.error('Error fetching recipes');
      }
    } catch (error) {
      console.error('Error fetching recipes:', error);
    } finally {
      setLoadingRecipes(false);
    }
  };

  // Auto-fetch recipes when cart changes
  useEffect(() => {
    const ingredients = cartItems
      .map((item) => item.product?.name)
      .filter(Boolean) as string[];

    if (ingredients.length > 0 && activeTab === 'recipes') {
      fetchRecipes(ingredients);
    } else if (ingredients.length === 0) {
      setRecipes([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems, activeTab]);

  // Xử lý khi chọn ảnh
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Kiểm tra kích thước (tối đa 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn 5MB.');
      return;
    }

    // Kiểm tra định dạng
    if (!file.type.startsWith('image/')) {
      alert('Vui lòng chọn file ảnh hợp lệ.');
      return;
    }

    // Convert sang base64
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setSelectedImage(base64String);
    };
    reader.onerror = () => {
      alert('Lỗi khi đọc file ảnh.');
    };
    reader.readAsDataURL(file);
  };

  // Xóa ảnh đã chọn
  const handleRemoveImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Xử lý paste ảnh từ clipboard
  const handlePasteImage = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;

        // Kiểm tra kích thước (tối đa 5MB)
        if (file.size > 5 * 1024 * 1024) {
          alert('Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn 5MB.');
          return;
        }

        // Convert sang base64
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64String = reader.result as string;
          setSelectedImage(base64String);
        };
        reader.onerror = () => {
          alert('Lỗi khi đọc file ảnh.');
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  };

  const handleSendMessage = async () => {
    if ((!input.trim() && !selectedImage) || sending) return;

    // Nếu chỉ có ảnh mà không có text, tự động hỏi về món ăn
    const userMessage = input.trim() || (selectedImage ? 'Món này làm như thế nào? Cần nguyên liệu gì?' : '');
    const imageToSend = selectedImage;
    setInput('');
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    // Kiểm tra xem có phải là đồng ý mua không
    const isPurchaseIntent = detectPurchaseIntent(userMessage);
    
    // Tìm message assistant gần nhất có sản phẩm đề xuất
    let lastAssistantMessage: ChatMessageWithProducts | null = null;
    if (isPurchaseIntent) {
      for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];
        if (msg && msg.role === 'assistant' && msg.products && msg.products.length > 0) {
          lastAssistantMessage = msg;
          break;
        }
      }
    }

    setMessages((prev) => {
      const newMessages: ChatMessageWithProducts[] = [
        ...prev,
        {
          role: 'user' as const,
          content: userMessage,
          image: imageToSend || undefined,
        },
      ];
      return limitMessages(newMessages);
    });
    setSending(true);

    // Nếu là đồng ý mua và có sản phẩm đề xuất, tự động thêm vào giỏ
    if (isPurchaseIntent && lastAssistantMessage?.products && lastAssistantMessage.products.length > 0) {
      try {
        const addedItems = await addSuggestedProductsToCart(
          lastAssistantMessage.products,
          lastAssistantMessage.productWeightMap
        );
        
        if (addedItems.length > 0) {
          setCartActionMessage(
            `Đã thêm ${addedItems.length} sản phẩm vào giỏ hàng: ${addedItems.join(', ')}.`
          );
        } else {
          setCartActionMessage('Không thể thêm sản phẩm vào giỏ hàng. Vui lòng thử lại.');
        }
      } catch (err) {
        console.error('Error adding suggested products to cart:', err);
        setCartActionMessage('Có lỗi xảy ra khi thêm sản phẩm vào giỏ hàng.');
      }
      
      setSending(false);
      return; // Không gửi message đến AI nếu đã xử lý đồng ý mua
    }

    try {
      // Giới hạn conversation history trước khi gửi đến API (5 đoạn hội thoại)
      const limitedHistory = limitMessages(messages);

      // Gọi API chat với RAG (có thể kèm ảnh)
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          image: imageToSend || undefined, // Gửi ảnh nếu có
          cartItems: cartItems,
          conversationHistory: limitedHistory,
        }),
      });

      if (response.ok) {
        const data = await response.json();

        // Thử xử lý cart_actions nếu chatbot trả về JSON theo định dạng đã hướng dẫn
        if (typeof data.response === 'string') {
          await handleCartActionsFromAI(data.response);
        }

        const baseProducts: Product[] = Array.isArray(data.products)
          ? data.products
          : [];

        // Parse tên sản phẩm và khối lượng từ AI response
        const productsFromAI = parseProductsFromAIResponse(data.response);
        
        // Parse khối lượng được nhắc trong câu hỏi (fallback)
        const weightInfo = parseWeightFromMessage(data.message || userMessage);

        // Chọn sản phẩm phù hợp nhất với câu hỏi và AI response
        let suggestedProducts: Product[] = [];
        
        // QUAN TRỌNG: Nếu AI response có đề cập nguyên liệu cụ thể, CHỈ hiển thị những sản phẩm đó
        // KHÔNG fallback sang baseProducts nếu không match
        if (productsFromAI.size > 0) {
          // Nếu có baseProducts, dùng để match
          // Nếu không có hoặc không match được, tìm kiếm lại từ API
          let productsToSearch = baseProducts;
          
          // Nếu không có baseProducts hoặc không match được, tìm kiếm lại từng nguyên liệu
          if (baseProducts.length === 0 || productsFromAI.size > baseProducts.length) {
            // Tìm kiếm lại từng nguyên liệu từ AI response
            const searchPromises: Promise<Product[]>[] = [];
            for (const [nameKey] of productsFromAI.entries()) {
              // Tìm kiếm sản phẩm theo tên nguyên liệu
              searchPromises.push(
                fetch(`/api/products/search?q=${encodeURIComponent(nameKey)}`)
                  .then(res => res.json())
                  .then(data => data.products || [])
                  .catch(() => [])
              );
            }
            
            const searchResults = await Promise.all(searchPromises);
            // Gộp kết quả tìm kiếm, loại bỏ trùng lặp
            const allSearchedProducts = new Map<number, Product>();
            for (const products of searchResults) {
              for (const p of products) {
                if (!allSearchedProducts.has(p.id)) {
                  allSearchedProducts.set(p.id, p);
                }
              }
            }
            
            // Kết hợp với baseProducts (ưu tiên baseProducts nếu có)
            productsToSearch = Array.from(allSearchedProducts.values());
            if (baseProducts.length > 0) {
              // Thêm baseProducts vào đầu (ưu tiên)
              const baseProductIds = new Set(baseProducts.map(p => p.id));
              for (const p of baseProducts) {
                if (!allSearchedProducts.has(p.id)) {
                  productsToSearch.unshift(p); // Thêm vào đầu
                }
              }
            }
          }
          
          if (productsToSearch.length > 0) {
            // Tìm sản phẩm khớp với tên được AI đề cập
            for (const [nameKey, weightInfo] of productsFromAI.entries()) {
              // Tìm sản phẩm khớp tốt nhất
              let bestMatch: Product | null = null;
              let bestScore = 0;

              // Tách các từ khóa từ nameKey (ví dụ: "thịt heo ba chỉ" -> ["thịt", "heo", "ba", "chỉ"])
              const nameKeyWords = nameKey.split(/\s+/).filter(w => w.length > 1);
              const firstWord = nameKeyWords[0]; // Từ đầu tiên (quan trọng nhất)
              const secondWord = nameKeyWords.length >= 2 ? nameKeyWords[1] : null; // Từ thứ 2

              for (const p of productsToSearch) {
                const pName = (p.name || '').toLowerCase();
                let score = 0;

                // Kiểm tra tên sản phẩm có chứa từ khóa hoặc ngược lại
                if (pName === nameKey) {
                  score = 10000; // Khớp hoàn toàn - điểm cao nhất
                } else if (pName.includes(nameKey)) {
                  score = 5000 + nameKey.length * 10; // Tên sản phẩm chứa toàn bộ từ khóa
                } else if (nameKey.includes(pName)) {
                  score = 4000; // Từ khóa chứa toàn bộ tên sản phẩm
                } else {
                  // Kiểm tra từng từ trong từ khóa
                  const matchedWords = nameKeyWords.filter(word => pName.includes(word));
                  
                  // QUAN TRỌNG: Từ đầu tiên PHẢI match (tránh match sai "trứng gà" thành "thịt gà")
                  if (firstWord && !pName.includes(firstWord)) {
                    score = 0; // Nếu từ đầu không match, không tính điểm
                    continue; // Bỏ qua sản phẩm này
                  }
                  
                  // QUAN TRỌNG: Nếu có từ thứ 2, từ thứ 2 CŨNG PHẢI match (tránh match "thịt heo ba chỉ" với "thịt bò")
                  // NHƯNG: Nếu nameKey chỉ có 2 từ (ví dụ: "trứng gà"), thì chỉ cần từ đầu match là đủ
                  // Vì có thể sản phẩm trong DB tên là "Trứng" hoặc "Trứng gà"
                  if (secondWord && nameKeyWords.length > 2 && !pName.includes(secondWord)) {
                    score = 0; // Nếu từ thứ 2 không match và có nhiều hơn 2 từ, không tính điểm
                    continue; // Bỏ qua sản phẩm này
                  }
                  
                  // Nếu chỉ có 2 từ (ví dụ: "trứng gà"), cho phép match nếu:
                  // - Từ đầu match VÀ
                  // - (Từ thứ 2 match HOẶC tên sản phẩm chứa từ đầu)
                  if (secondWord && nameKeyWords.length === 2 && !pName.includes(secondWord)) {
                    // Nếu tên sản phẩm chỉ chứa từ đầu (ví dụ: "Trứng" khi tìm "trứng gà"), vẫn cho điểm
                    if (pName === firstWord || pName.startsWith(firstWord + ' ')) {
                      score = 100; // Điểm thấp nhưng vẫn chấp nhận
                    } else {
                      score = 0;
                      continue;
                    }
                  }
                  
                  // Nếu đã pass kiểm tra từ đầu và từ thứ 2, tính điểm
                  if (matchedWords.length === nameKeyWords.length) {
                    // Tất cả các từ đều match
                    score = 3000 + matchedWords.length * 20;
                  } else if (matchedWords.length >= 2) {
                    // Ít nhất 2 từ match (đã đảm bảo từ đầu và từ thứ 2 match)
                    score = matchedWords.length * 100;
                  } else {
                    // Chỉ có 1 từ match (từ đầu) - điểm thấp
                    score = 50;
                  }
                }

                // Bonus nếu có cụm từ quan trọng match (ví dụ: "ba chỉ", "cải xanh", "mồng tơi")
                if (nameKeyWords.length >= 2) {
                  const importantPhrase = nameKeyWords.slice(-2).join(' '); // 2 từ cuối
                  if (pName.includes(importantPhrase)) {
                    score += 500; // Bonus lớn cho cụm từ quan trọng
                  }
                  
                  // Bonus cho cụm từ giữa (ví dụ: "heo ba" trong "thịt heo ba chỉ")
                  if (nameKeyWords.length >= 3) {
                    const middlePhrase = nameKeyWords.slice(1, 3).join(' '); // 2 từ giữa
                    if (pName.includes(middlePhrase)) {
                      score += 300;
                    }
                  }
                }
                
                // Bonus đặc biệt cho từ đầu tiên match chính xác (ví dụ: "trứng" trong "trứng gà")
                if (firstWord && pName.startsWith(firstWord)) {
                  score += 200; // Bonus lớn nếu bắt đầu bằng từ đầu tiên
                }

                if (score > bestScore && score >= 50) { // Tăng ngưỡng lên 50 để chặt chẽ hơn
                  bestScore = score;
                  bestMatch = p;
                }
              }

              // Chỉ thêm nếu tìm thấy match tốt (score >= 50, nhưng cho phép 100 nếu chỉ có 2 từ)
              const minScore = nameKeyWords.length === 2 ? 100 : 50;
              if (bestMatch && bestScore >= minScore && !suggestedProducts.find(p => p.id === bestMatch!.id)) {
                suggestedProducts.push(bestMatch);
              }
            }
          }
        } else if (baseProducts.length > 0) {
          // Nếu không có nguyên liệu cụ thể trong AI response, dùng logic cũ
          suggestedProducts = selectBestProductForMessage(
            data.message || userMessage,
            baseProducts
          );
        }

        // Tạo object sản phẩm -> khối lượng từ AI response
        // Sử dụng cùng logic matching như khi chọn sản phẩm để đảm bảo map đúng
        const productWeightMap: Record<number, { ratio: number; label: string; unit: string }> = {};
        if (productsFromAI.size > 0 && suggestedProducts.length > 0) {
          // Tạo map từ nameKey -> weightInfo để dễ tìm
          const weightInfoMap = new Map<string, { weight: number; unit: string; label: string }>();
          for (const [nameKey, weightInfo] of productsFromAI.entries()) {
            weightInfoMap.set(nameKey, weightInfo);
          }

          // Map khối lượng cho từng sản phẩm đã chọn
          for (const product of suggestedProducts) {
            const pName = (product.name || '').toLowerCase();
            let bestMatchKey: string | null = null;
            let bestScore = 0;

            // Tìm nameKey khớp tốt nhất với tên sản phẩm
            for (const [nameKey, weightInfo] of productsFromAI.entries()) {
              const nameKeyWords = nameKey.split(/\s+/).filter(w => w.length > 1);
              const firstWord = nameKeyWords[0];
              let score = 0;

              if (pName === nameKey) {
                score = 1000; // Khớp hoàn toàn
              } else if (pName.includes(nameKey)) {
                score = 500 + nameKey.length * 10;
              } else if (nameKey.includes(pName)) {
                score = 400;
              } else {
                const matchedWords = nameKeyWords.filter(word => pName.includes(word));
                if (firstWord && !pName.includes(firstWord)) {
                  score = 0; // Từ đầu không match
                } else if (matchedWords.length === nameKeyWords.length) {
                  score = 300 + matchedWords.length * 20;
                } else if (matchedWords.length > 0) {
                  score = matchedWords.length * 15;
                }
              }

              if (score > bestScore && score >= 15) {
                bestScore = score;
                bestMatchKey = nameKey;
              }
            }

            // Nếu tìm thấy match tốt, map khối lượng
            if (bestMatchKey && weightInfoMap.has(bestMatchKey)) {
              const weightInfo = weightInfoMap.get(bestMatchKey)!;
              productWeightMap[product.id] = {
                ratio: weightInfo.weight,
                label: weightInfo.label,
                unit: weightInfo.unit,
              };
            }
          }
        }

        // Parse công thức từ AI response nếu có
        let recipeFromImage: Recipe | null = null;
        try {
          // Tìm JSON recipe trong response - tìm cả nested JSON
          const jsonPatterns = [
            /\{[\s\S]*?"recipe"[\s\S]*?\}/, // Pattern 1: tìm object có key "recipe"
            /\{[\s\S]*?"title"[\s\S]*?"steps"[\s\S]*?\}/, // Pattern 2: tìm object có title và steps
          ];
          
          let recipeJson: any = null;
          for (const pattern of jsonPatterns) {
            const match = data.response.match(pattern);
            if (match) {
              try {
                recipeJson = JSON.parse(match[0]);
                if (recipeJson.recipe || (recipeJson.title && recipeJson.steps)) {
                  break;
                }
              } catch (e) {
                // Thử parse lại với các ký tự đặc biệt
                continue;
              }
            }
          }
          
          if (recipeJson) {
            const recipe = recipeJson.recipe || recipeJson;
            if (recipe && (recipe.title || recipe.steps)) {
              // Lấy danh sách nguyên liệu từ suggestedProducts
              const usedIngredients = suggestedProducts.map(p => p.name);
              const additionalIngredients: string[] = []; // Có thể parse từ AI response nếu cần
              
              // Parse steps - đảm bảo là array
              let steps: string[] = [];
              if (Array.isArray(recipe.steps)) {
                steps = recipe.steps;
              } else if (typeof recipe.steps === 'string') {
                // Nếu steps là string, tách thành array
                steps = recipe.steps.split('\n').filter((s: string) => s.trim().length > 0);
              }
              
              recipeFromImage = {
                title: recipe.title || 'Món ăn từ ảnh',
                used_ingredients: usedIngredients,
                additional_ingredients: additionalIngredients,
                steps: steps,
                time_minutes: recipe.time_minutes || 30,
                calories_estimate: recipe.calories_estimate || undefined,
              };
              
              // Thêm công thức vào recipes state
              if (recipeFromImage.steps.length > 0) {
                setRecipes(prev => [recipeFromImage!, ...prev]);
                // Tự động chuyển sang tab recipes
                setActiveTab('recipes');
              }
            }
          }
        } catch (err) {
          console.error('Error parsing recipe from AI response:', err);
        }
        
        // Loại bỏ phần JSON recipe khỏi content để chỉ hiển thị nguyên liệu
        let chatContent = data.response;
        if (recipeFromImage) {
          // Loại bỏ phần JSON recipe
          chatContent = chatContent.replace(/\{[\s\S]*"recipe"[\s\S]*\}/, '').trim();
          // Loại bỏ phần "Công thức nấu ăn" nếu có
          chatContent = chatContent.replace(/3\.\s*Công thức[\s\S]*$/i, '').trim();
        }

        setMessages((prev) => {
          const newMessages: ChatMessageWithProducts[] = [
            ...prev,
            {
              role: 'assistant' as const,
              content: chatContent,
              products: suggestedProducts,
              suggestedWeightRatio: weightInfo?.ratio,
              suggestedWeightLabel: weightInfo?.label,
              productWeightMap: productWeightMap, // Lưu map khối lượng cho từng sản phẩm
            },
          ];
          return limitMessages(newMessages);
        });
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Lỗi không xác định' }));
        
        // Xử lý thông báo lỗi thân thiện hơn
        let errorMessage = 'Xin lỗi, có lỗi xảy ra. Vui lòng thử lại sau.';
        
        if (errorData.error) {
          const errorStr = typeof errorData.error === 'string' 
            ? errorData.error 
            : JSON.stringify(errorData.error);
          
          // Kiểm tra các loại lỗi phổ biến
          if (errorStr.includes('overloaded') || errorStr.includes('503') || errorStr.includes('UNAVAILABLE')) {
            errorMessage = 'Xin lỗi, hệ thống AI đang quá tải. Vui lòng đợi vài giây rồi thử lại.';
          } else if (errorStr.includes('quota')) {
            errorMessage = 'Xin lỗi, đã vượt quá quota của API. Vui lòng thử lại sau.';
          } else if (errorStr.includes('API_KEY') || errorStr.includes('API key')) {
            errorMessage = 'Xin lỗi, có lỗi cấu hình API. Vui lòng liên hệ quản trị viên.';
          } else {
            // Chỉ hiển thị message ngắn gọn, không hiển thị toàn bộ JSON
            errorMessage = 'Xin lỗi, có lỗi xảy ra khi xử lý yêu cầu. Vui lòng thử lại sau.';
          }
        }
        
        setMessages((prev) => {
          const newMessages: ChatMessageWithProducts[] = [
            ...prev,
            {
              role: 'assistant' as const,
              content: errorMessage,
            },
          ];
          return limitMessages(newMessages);
        });
      }
    } catch (error: any) {
      console.error('Error sending message:', error);
      setMessages((prev) => {
        const newMessages: ChatMessageWithProducts[] = [
          ...prev,
          {
            role: 'assistant' as const,
            content: 'Xin lỗi, có lỗi xảy ra khi kết nối với server. Vui lòng thử lại sau.',
          },
        ];
        return limitMessages(newMessages);
      });
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <>
      {/* Chat Button */}
      {!isOpen && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(true);
          }}
          className="fixed bottom-6 right-6 bg-green-600 text-white rounded-full w-16 h-16 shadow-lg hover:bg-green-700 transition flex items-center justify-center text-2xl z-50"
          aria-label="Mở chatbox"
          style={{ left: 'auto', right: '24px' }}
        >
          💬
        </button>
      )}

      {/* Chatbox */}
      {isOpen && (
        <div 
          className="ai-chatbox fixed bottom-6 right-6 w-96 h-[600px] bg-white rounded-lg shadow-2xl flex flex-col z-50 border border-gray-200" 
          style={{ left: 'auto', right: '24px', writingMode: 'horizontal-tb', direction: 'ltr' }}
        >
          {/* Header */}
          <div className="bg-green-600 text-white p-4 rounded-t-lg flex justify-between items-center" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
            <h3 className="font-bold text-lg" style={{ whiteSpace: 'normal' }}>Trợ lý AI</h3>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(false);
              }}
              className="text-white hover:text-gray-200"
              aria-label="Đóng chatbox"
            >
              ✕
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActiveTab('chat');
              }}
              className={`flex-1 py-3 text-center font-medium transition ${
                activeTab === 'chat'
                  ? 'bg-green-50 text-green-600 border-b-2 border-green-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
              style={{ whiteSpace: 'normal' }}
            >
              Chat
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActiveTab('recipes');
              }}
              className={`flex-1 py-3 text-center font-medium transition ${
                activeTab === 'recipes'
                  ? 'bg-green-50 text-green-600 border-b-2 border-green-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
              style={{ whiteSpace: 'normal' }}
            >
              Gợi ý món
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
            {activeTab === 'chat' ? (
              <div className="space-y-4" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
                {messages.length === 0 && (
                  <div className="text-center text-gray-500 py-8" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
                    <p style={{ whiteSpace: 'normal', wordBreak: 'normal', display: 'block' }}>Xin chào! Tôi là trợ lý AI của bạn.</p>
                    <p className="text-sm mt-2" style={{ whiteSpace: 'normal', wordBreak: 'normal', display: 'block' }}>
                      Hãy hỏi tôi về mua sắm và nấu ăn!
                    </p>
                  </div>
                )}
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                    style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}
                  >
                    <div className="max-w-[80%] space-y-2">
                    <div
                        className={`rounded-lg p-3 ${
                        msg.role === 'user'
                          ? 'bg-green-600 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                      style={{ 
                        writingMode: 'horizontal-tb', 
                        whiteSpace: 'normal', 
                        wordBreak: 'normal',
                        display: 'block',
                          direction: 'ltr',
                      }}
                    >
                      {/* Hiển thị ảnh nếu có */}
                      {msg.image && (
                        <div className="mb-2">
                          <img
                            src={msg.image}
                            alt="Uploaded"
                            className="max-w-full max-h-48 rounded-md object-contain"
                            style={{ maxWidth: '300px' }}
                          />
                        </div>
                      )}
                      {msg.content}
                      </div>

                      {/* Product cards gợi ý từ chatbot */}
                      {msg.role === 'assistant' &&
                        msg.products &&
                        msg.products.length > 0 && (
                          <div className="space-y-2">
                            {msg.products.map((product) => (
                              <div
                                key={product.id}
                                className="flex gap-2 border border-gray-200 rounded-lg p-2 bg-white shadow-sm"
                              >
                                <div className="w-16 h-16 flex-shrink-0 rounded-md overflow-hidden bg-gray-100">
                                  <img
                                    src={product.image}
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src =
                                        'https://via.placeholder.com/100x100?text=No+Image';
                                    }}
                                  />
                                </div>
                                <div className="flex-1">
                                  <div className="text-sm font-semibold text-gray-900 line-clamp-2">
                                    {product.name}
                                  </div>
                                  {/* Tag phụ theo loại sản phẩm: Thịt bò, Thịt gà, Thịt heo, Rau, Cá... */}
                                  {(() => {
                                    const type = detectProductTypeFromProduct(product);
                                    let typeLabel: string | null = null;

                                    switch (type) {
                                      case 'bo':
                                        typeLabel = 'Thịt bò';
                                        break;
                                      case 'heo':
                                        typeLabel = 'Thịt heo';
                                        break;
                                      case 'ga':
                                        typeLabel = 'Thịt gà';
                                        break;
                                      case 'ca':
                                        typeLabel = 'Cá / hải sản';
                                        break;
                                      case 'rau':
                                        typeLabel = 'Rau xanh';
                                        break;
                                      case 'cu':
                                        typeLabel = 'Củ, quả';
                                        break;
                                      case 'traicay':
                                        typeLabel = 'Trái cây';
                                        break;
                                      case 'giavi':
                                        typeLabel = 'Gia vị';
                                        break;
                                      case 'gaobot':
                                        typeLabel = 'Gạo, bột';
                                        break;
                                      default:
                                        typeLabel = null;
                                    }

                                    if (!typeLabel) return null;

                                    return (
                                      <div className="mt-1 flex flex-wrap gap-1">
                                        <span className="px-2 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-[11px] text-gray-600">
                                          {typeLabel}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                  {(() => {
                                    const isPiece =
                                      !product.unit_type ||
                                      product.unit_type === 'piece';
                                    const baseUnitPrice =
                                      product.base_unit_price || product.price;

                                    let displayPrice = product.price;
                                    let subLabel = '';

                                    // Ưu tiên dùng khối lượng từ productWeightMap (parse từ AI response)
                                    const productWeight = msg.productWeightMap?.[product.id];
                                    
                                    // Kiểm tra trứng - base_unit_price là giá cho 10 quả (hoặc 20 quả cho trứng cút)
                                    const isEgg = (product.sub_category && product.sub_category.includes('Trứng')) ||
                                                  (product.category && product.category.includes('Trứng')) ||
                                                  product.name.toLowerCase().includes('trứng');
                                    
                                    if (productWeight) {
                                      // Nếu productWeight có unit là "piece" (bó, cái, quả...)
                                      if (productWeight.unit === 'piece') {
                                        // Sản phẩm bán theo cái/bó/quả
                                        if (isEgg) {
                                          // Trứng: tính giá theo số quả
                                          const eggsPerPack = product.name.toLowerCase().includes('cút') ? 20 : 10;
                                          const pricePerEgg = baseUnitPrice / eggsPerPack;
                                          displayPrice = pricePerEgg * productWeight.ratio;
                                        } else {
                                          // Sản phẩm piece khác: giá không đổi (mỗi cái/bó có giá cố định)
                                          displayPrice = product.price;
                                        }
                                        subLabel = productWeight.label;
                                      } else if (!isPiece) {
                                        // Sản phẩm bán theo kg/lít, tính giá theo khối lượng
                                        displayPrice = baseUnitPrice * productWeight.ratio;
                                        subLabel = productWeight.label;
                                      } else {
                                        // Fallback: sản phẩm piece nhưng không có unit trong productWeight
                                        if (isEgg) {
                                          const eggsPerPack = product.name.toLowerCase().includes('cút') ? 20 : 10;
                                          const pricePerEgg = baseUnitPrice / eggsPerPack;
                                          displayPrice = pricePerEgg;
                                        } else {
                                          displayPrice = product.price;
                                        }
                                        subLabel = productWeight.label || '1 cái';
                                      }
                                    } else if (!isPiece && msg.suggestedWeightRatio) {
                                      // Fallback: dùng khối lượng từ câu hỏi
                                      displayPrice =
                                        baseUnitPrice * msg.suggestedWeightRatio;
                                      subLabel = msg.suggestedWeightLabel || '';
                                    } else if (isPiece) {
                                      subLabel = '1 cái';
                                    } else if (
                                      product.unit_type === 'kg' ||
                                      product.unit_type === 'gram'
                                    ) {
                                      subLabel = '1 kg';
                                    } else if (
                                      product.unit_type === 'liter' ||
                                      product.unit_type === 'ml'
                                    ) {
                                      subLabel = '1 lít';
                                    }

                                    return (
                                      <>
                                        <div className="text-xs text-green-600 font-bold mt-1">
                                          {displayPrice.toLocaleString('vi-VN')} ₫
                                        </div>
                                        {subLabel && (
                                          <div className="text-[11px] text-gray-500">
                                            {subLabel}
                                          </div>
                                        )}
                                      </>
                                    );
                                  })()}
                                  <button
                                    className={`mt-2 inline-flex items-center px-2 py-1 text-xs rounded-md transition ${
                                      addedProductId === product.id
                                        ? 'bg-green-700 text-white'
                                        : 'bg-green-600 text-white hover:bg-green-700'
                                    } ${addingProductId === product.id ? 'opacity-80 cursor-not-allowed' : ''}`}
                                    disabled={addingProductId === product.id}
                                    onClick={async (e) => {
                                      e.preventDefault();
                                      e.stopPropagation();

                                      setAddingProductId(product.id);

                                      const isPiece =
                                        !product.unit_type ||
                                        product.unit_type === 'piece';

                                      const body: any = {
                                        productId: product.id,
                                      };

                                      // Ưu tiên dùng khối lượng từ productWeightMap (parse từ AI response)
                                      const productWeight = msg.productWeightMap?.[product.id];

                                      if (productWeight && productWeight.unit === 'piece') {
                                        // Sản phẩm bán theo bó/cái/quả, dùng quantity
                                        body.quantity = Math.max(1, Math.round(productWeight.ratio));
                                      } else if (isPiece) {
                                        // Sản phẩm piece nhưng không có productWeight
                                        body.quantity = 1;
                                      } else {
                                        // Sản phẩm bán theo kg/lít
                                        let ratio = 0.5;
                                        let weightUnit: UnitType = product.unit_type || 'kg';

                                        if (productWeight) {
                                          ratio = productWeight.ratio;
                                          // Xác định unit từ productWeight.unit hoặc label
                                          if (productWeight.unit === 'gram') {
                                            weightUnit = 'gram';
                                            ratio = productWeight.ratio * 1000; // convert kg->gram nếu cần
                                          } else if (productWeight.unit === 'kg') {
                                            weightUnit = 'kg';
                                          } else if (productWeight.unit === 'ml') {
                                            weightUnit = 'ml';
                                            ratio = productWeight.ratio * 1000; // convert l->ml nếu cần
                                          } else if (productWeight.unit === 'liter') {
                                            weightUnit = 'liter';
                                          } else {
                                            // Fallback: parse từ label
                                            if (productWeight.label.includes('g') && !productWeight.label.includes('kg')) {
                                              weightUnit = 'gram';
                                            } else if (productWeight.label.includes('kg')) {
                                              weightUnit = 'kg';
                                            } else if (productWeight.label.includes('ml')) {
                                              weightUnit = 'ml';
                                            } else if (productWeight.label.includes('l')) {
                                              weightUnit = 'liter';
                                            }
                                          }
                                        } else if (msg.suggestedWeightRatio && msg.suggestedWeightRatio > 0) {
                                          ratio = msg.suggestedWeightRatio;
                                        }

                                        body.quantity = 0;
                                        body.weight_unit = weightUnit;
                                        body.weight_value = ratio;
                                      }

                                      try {
                                        const res = await fetch('/api/cart', {
                                          method: 'POST',
                                          headers: {
                                            'Content-Type': 'application/json',
                                          },
                                          body: JSON.stringify(body),
                                        });
                                        if (!res.ok) {
                                          console.error(
                                            'Failed to add product from card',
                                            await res.text()
                                          );
                                          setAddingProductId(null);
                                          return;
                                        }
                                        setCartActionMessage(
                                          `Đã thêm vào giỏ: ${product.name}.`
                                        );
                                        setAddedProductId(product.id);
                                        // Refresh cart trong component cha
                                        if (onCartUpdate) {
                                          onCartUpdate();
                                        }
                                        setTimeout(() => {
                                          setAddedProductId(null);
                                        }, 1200);
                                      } catch (err) {
                                        console.error(
                                          'Error adding product from card',
                                          err
                                        );
                                      } finally {
                                        setAddingProductId(null);
                                      }
                                    }}
                                  >
                                    {addingProductId === product.id ? (
                                      <span className="flex items-center gap-1">
                                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                        Đang thêm...
                                      </span>
                                    ) : addedProductId === product.id ? (
                                      <span className="flex items-center gap-1">
                                        <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          className="h-4 w-4"
                                          viewBox="0 0 20 20"
                                          fill="currentColor"
                                        >
                                          <path
                                            fillRule="evenodd"
                                            d="M16.707 5.293a1 1 0 010 1.414l-7.5 7.5a1 1 0 01-1.414 0l-3-3a1 1 0 111.414-1.414L8.5 12.086l6.793-6.793a1 1 0 011.414 0z"
                                            clipRule="evenodd"
                                          />
                                        </svg>
                                        Đã thêm
                                      </span>
                                    ) : (
                                      '+ Thêm vào giỏ'
                                    )}
                                  </button>
                    </div>
                  </div>
                ))}
                          </div>
                        )}
                    </div>
                  </div>
                ))}
                {cartActionMessage && (
                  <div className="text-xs text-green-600 mt-2" style={{ whiteSpace: 'normal' }}>
                    {cartActionMessage}
                  </div>
                )}
                {sending && (
                  <div className="flex justify-start" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
                    <div className="bg-gray-100 rounded-lg p-3" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
                      <div className="flex gap-1" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div
                          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0.1s' }}
                        ></div>
                        <div
                          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                          style={{ animationDelay: '0.2s' }}
                        ></div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            ) : (
              <div className="space-y-4" style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}>
                {loadingRecipes ? (
                  <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                    <p className="mt-2 text-gray-600 text-sm" style={{ whiteSpace: 'normal', wordBreak: 'normal' }}>
                      Đang tìm gợi ý món ăn...
                    </p>
                  </div>
                ) : recipes.length === 0 ? (
                  <div className="text-center text-gray-500 py-8" style={{ writingMode: 'horizontal-tb' }}>
                    <p style={{ whiteSpace: 'normal', wordBreak: 'normal' }}>Chưa có gợi ý món ăn.</p>
                    <p className="text-sm mt-2" style={{ whiteSpace: 'normal', wordBreak: 'normal' }}>
                      Thêm nguyên liệu vào giỏ hàng để nhận gợi ý!
                    </p>
                  </div>
                ) : (
                  recipes.map((recipe, idx) => (
                    <div
                      key={idx}
                      className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                      style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}
                    >
                      <h4 className="font-bold text-lg text-gray-900 mb-2">
                        {recipe.title}
                      </h4>
                      <div className="text-sm text-gray-600 mb-2">
                        <p>
                          <span className="font-medium">Thời gian:</span>{' '}
                          {recipe.time_minutes} phút
                        </p>
                        {recipe.calories_estimate && (
                          <p>
                            <span className="font-medium">Calo:</span>{' '}
                            {recipe.calories_estimate} kcal
                          </p>
                        )}
                      </div>
                      <div className="mb-2">
                        <p className="text-xs text-gray-500 mb-1">
                          Nguyên liệu đã có:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {recipe.used_ingredients.map((ing, i) => (
                            <span
                              key={i}
                              className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded"
                            >
                              {ing}
                            </span>
                          ))}
                        </div>
                      </div>
                      {recipe.additional_ingredients.length > 0 && (
                        <div className="mb-2">
                          <p className="text-xs text-gray-500 mb-1">
                            Cần thêm:
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {recipe.additional_ingredients.map((ing, i) => {
                              const ingredientKey = `${recipe.title}-${ing}-${i}`;
                              const isAdding = addingIngredient === ingredientKey;
                              const addedProductId = addedIngredients[ingredientKey];
                              
                              return (
                                <div
                                  key={i}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded"
                                >
                                  <span>{ing}</span>
                                  <button
                                    onClick={async () => {
                                      if (isAdding || addedProductId) return;
                                      
                                      setAddingIngredient(ingredientKey);
                                      try {
                                        // Tìm kiếm sản phẩm theo tên nguyên liệu
                                        const searchResponse = await fetch(
                                          `/api/products/search?q=${encodeURIComponent(ing)}`
                                        );
                                        const searchData = await searchResponse.json();
                                        const products = searchData.products || [];
                                        
                                        if (products.length === 0) {
                                          setCartActionMessage(`Không tìm thấy sản phẩm "${ing}" trong cửa hàng.`);
                                          return;
                                        }
                                        
                                        // Lấy sản phẩm đầu tiên (khớp nhất)
                                        const product = products[0];
                                        const isPiece = !product.unit_type || product.unit_type === 'piece';
                                        
                                        const body: any = {
                                          productId: product.id,
                                        };
                                        
                                        if (isPiece) {
                                          body.quantity = 1;
                                        } else {
                                          // Mặc định 0.5 kg hoặc 0.5 lít
                                          body.quantity = 0;
                                          body.weight_unit = product.unit_type;
                                          body.weight_value = 0.5;
                                        }
                                        
                                        const res = await fetch('/api/cart', {
                                          method: 'POST',
                                          headers: {
                                            'Content-Type': 'application/json',
                                          },
                                          body: JSON.stringify(body),
                                        });
                                        
                                        if (res.ok) {
                                          setAddedIngredients(prev => ({
                                            ...prev,
                                            [ingredientKey]: product.id,
                                          }));
                                          setCartActionMessage(`Đã thêm "${product.name}" vào giỏ hàng.`);
                                          
                                          // Refresh cart trong component cha
                                          if (onCartUpdate) {
                                            onCartUpdate();
                                          }
                                          
                                          // Reset message sau 2 giây
                                          setTimeout(() => {
                                            setCartActionMessage(null);
                                          }, 2000);
                                        } else {
                                          const errorText = await res.text();
                                          console.error('Failed to add product:', errorText);
                                          setCartActionMessage(`Không thể thêm "${ing}" vào giỏ hàng.`);
                                        }
                                      } catch (err) {
                                        console.error('Error adding ingredient to cart:', err);
                                        setCartActionMessage(`Có lỗi xảy ra khi thêm "${ing}".`);
                                      } finally {
                                        setAddingIngredient(null);
                                      }
                                    }}
                                    disabled={isAdding || !!addedProductId}
                                    className={`ml-1 w-5 h-5 flex items-center justify-center rounded text-xs font-bold transition ${
                                      addedProductId
                                        ? 'bg-green-600 text-white cursor-default'
                                        : isAdding
                                        ? 'bg-gray-400 text-white cursor-not-allowed'
                                        : 'bg-green-600 text-white hover:bg-green-700 cursor-pointer'
                                    }`}
                                    title={addedProductId ? 'Đã thêm' : isAdding ? 'Đang thêm...' : 'Thêm vào giỏ hàng'}
                                  >
                                    {isAdding ? (
                                      <svg
                                        className="animate-spin h-3 w-3"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                      >
                                        <circle
                                          className="opacity-25"
                                          cx="12"
                                          cy="12"
                                          r="10"
                                          stroke="currentColor"
                                          strokeWidth="4"
                                        ></circle>
                                        <path
                                          className="opacity-75"
                                          fill="currentColor"
                                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                      </svg>
                                    ) : addedProductId ? (
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-3 w-3"
                                        viewBox="0 0 20 20"
                                        fill="currentColor"
                                      >
                                        <path
                                          fillRule="evenodd"
                                          d="M16.707 5.293a1 1 0 010 1.414l-7.5 7.5a1 1 0 01-1.414 0l-3-3a1 1 0 111.414-1.414L8.5 12.086l6.793-6.793a1 1 0 011.414 0z"
                                          clipRule="evenodd"
                                        />
                                      </svg>
                                    ) : (
                                      '+'
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      <details className="mt-2">
                        <summary className="text-sm font-medium text-gray-700 cursor-pointer">
                          Công thức
                        </summary>
                        <ol className="mt-2 space-y-1 text-sm text-gray-600 list-decimal list-inside">
                          {recipe.steps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </details>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Input (only for chat tab) */}
          {activeTab === 'chat' && (
            <div 
              className="border-t p-4" 
              style={{ writingMode: 'horizontal-tb', direction: 'ltr' }}
              onPaste={handlePasteImage}
            >
              {/* Preview ảnh đã chọn */}
              {selectedImage && (
                <div className="mb-2 relative inline-block">
                  <img
                    src={selectedImage}
                    alt="Preview"
                    className="max-w-32 max-h-32 rounded-md object-cover border border-gray-300"
                  />
                  <button
                    onClick={handleRemoveImage}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                    type="button"
                  >
                    ×
                  </button>
                </div>
              )}
              
              <div className="flex gap-2">
                {/* Input file ẩn */}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                  id="image-upload"
                />
                
                {/* Nút upload ảnh */}
                <label
                  htmlFor="image-upload"
                  className="flex items-center justify-center px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer transition"
                  title="Tải ảnh lên"
                >
                  <svg
                    className="w-5 h-5 text-gray-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </label>
                
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  onPaste={handlePasteImage}
                  placeholder="Nhập tin nhắn hoặc dán ảnh (Ctrl+V)..."
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500 text-black"
                  disabled={sending}
                  style={{ writingMode: 'horizontal-tb', direction: 'ltr', color: '#000000' }}
                />
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSendMessage();
                  }}
                  disabled={sending || (!input.trim() && !selectedImage)}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ whiteSpace: 'normal' }}
                >
                  Gửi
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

