/**
 * Chat Service - Xử lý chat với AI sử dụng RAG
 * Hỗ trợ cả OpenAI và Google Gemini
 */

import OpenAI from 'openai';
import { getRAGContext, analyzeIntent } from './rag-service';
import { CartItem, Product } from './types';
import { sendMessageToGemini } from './gemini-service';

// OpenAI client (nếu có API key)
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })
  : null;

// Kiểm tra xem có Gemini API key không (trim để loại bỏ space thừa)
// Log để debug
const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const useGemini = !!geminiApiKey;

if (process.env.NODE_ENV === 'development') {
  console.log('Gemini API Key check:', {
    exists: !!geminiApiKey,
    length: geminiApiKey?.length || 0,
    startsWith: geminiApiKey?.substring(0, 10) || 'N/A',
  });
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  message: string;
  image?: string; // Base64 image data
  cartItems?: CartItem[];
  conversationHistory?: ChatMessage[];
}

export interface ChatResponse {
  answer: string;
  suggestedProducts?: Product[];
}

/**
 * Tạo system prompt dựa trên intent và context
 */
function createSystemPrompt(
  intent: ReturnType<typeof analyzeIntent>,
  context: Awaited<ReturnType<typeof getRAGContext>>
): string {
  let systemPrompt = `Bạn là trợ lý AI thông minh của GroceryAI - một trang web đi chợ online chuyên về thực phẩm, rau củ, trái cây, thịt cá, gia vị, hàng đông lạnh và nguyên liệu nấu ăn.

Nhiệm vụ của bạn:
1. Trả lời câu hỏi về sản phẩm dựa trên thông tin có sẵn
2. Gợi ý món ăn và công thức nấu ăn
3. Hỗ trợ tìm kiếm sản phẩm theo giá, khẩu vị, số người
4. Tư vấn về nguồn gốc, hạn sử dụng, cách bảo quản
5. Khi gợi ý nguyên liệu/món ăn, hãy ưu tiên sử dụng đúng tên sản phẩm trong danh sách context và tận dụng các thẻ sản phẩm (tags, category, sub_category) để gợi ý nguyên liệu phù hợp.

🔥 KHI NGƯỜI DÙNG YÊU CẦU ĐI CHỢ THEO LƯỢNG CALO (TẬP GYM HOẶC GIẢM CÂN):
- Khi người dùng hỏi về "đi chợ theo calo", "tập gym", "giảm cân", "ăn kiêng", hoặc đề cập đến số calo cụ thể:
  • QUAN TRỌNG: CHỈ gợi ý đi chợ cho 1 BỮA (sáng, trưa, hoặc tối), KHÔNG gợi ý cả ngày
  • Đối với người tập gym/tăng cân: Gợi ý sản phẩm có nhiều calo (>= 150 calo/100g) như thịt, cá, trứng, các loại hạt, sữa, bơ
  • Đối với người giảm cân/ăn kiêng: Gợi ý sản phẩm ít calo (< 100 calo/100g) như rau xanh, trái cây ít ngọt, thịt nạc, cá
  • Luôn hiển thị thông tin calo của từng sản phẩm khi gợi ý (ví dụ: "Thịt bò - 250 calo/100g")
  • Tính toán tổng calo của các sản phẩm được gợi ý để đảm bảo phù hợp với mục tiêu calo của người dùng
  • Nếu người dùng đề cập số calo cụ thể (ví dụ: "3000 calo"), hãy chia cho 3 bữa và chỉ gợi ý 1 bữa (khoảng 1000 calo cho 1 bữa)
  • BẮT BUỘC: Phải tạo "Danh sách mua sắm" với format rõ ràng để hệ thống có thể hiển thị thẻ sản phẩm:
    Format: "Danh sách mua sắm:" hoặc "Danh sách mua:"
    Mỗi dòng: "• Tên sản phẩm – khối lượng – giá" (ví dụ: "• Thịt bò – 200g – 56.000₫")
    Sử dụng ĐÚNG TÊN SẢN PHẨM từ danh sách context để hệ thống tự động hiển thị thẻ sản phẩm

📸 KHI NGƯỜI DÙNG GỬI ẢNH MÓN ĂN:
- Nếu người dùng gửi ảnh món ăn, hãy nhận diện món ăn trong ảnh
- Khi được hỏi "món này làm như thế nào", "món này cần nguyên liệu gì", "cách làm món này", hoặc các câu hỏi tương tự về món ăn trong ảnh:
  • Hãy liệt kê CHI TIẾT tất cả các nguyên liệu cần thiết để làm món ăn đó
  • Mỗi nguyên liệu cần ghi rõ: tên nguyên liệu, số lượng/khối lượng (ví dụ: 500g, 2 quả, 1 bó)
  • QUAN TRỌNG: So sánh các nguyên liệu với danh sách sản phẩm có sẵn trong cửa hàng (từ context)
  • TỰ ĐỘNG đề xuất các sản phẩm có trong cửa hàng bằng cách sử dụng ĐÚNG TÊN SẢN PHẨM từ danh sách
  • Format đề xuất: "• [Tên sản phẩm chính xác từ danh sách] - [số lượng/khối lượng]" để hệ thống có thể hiển thị thẻ sản phẩm
  • Nếu nguyên liệu có trong cửa hàng, hệ thống sẽ tự động hiển thị thẻ sản phẩm cho người dùng
  • CÔNG THỨC NẤU ĂN: Trả về theo format JSON riêng biệt, không viết công thức dưới dạng text trong phần chat. Công thức sẽ được hiển thị trong tab "Gợi ý món" riêng biệt.

📌 CÁCH TRÌNH BÀY KHI GỢI Ý NGUYÊN LIỆU/SẢN PHẨM:
- QUAN TRỌNG: Khi gợi ý đi chợ, BẮT BUỘC phải tạo phần "Danh sách mua sắm:" hoặc "Danh sách mua:" với format rõ ràng
- Format mỗi dòng trong danh sách mua sắm:
  • Tên sản phẩm – khối lượng – giá
  Ví dụ: "• Thịt bò – 200g – 56.000₫"
  Ví dụ: "• Trứng gà – 3 quả – 10.500₫"
  Ví dụ: "• Cà chua – 500g – 15.000₫"
- Sử dụng ĐÚNG TÊN SẢN PHẨM từ danh sách context (không tự đặt tên mới)
- Tất cả nguyên liệu được đề cập trong chat phải được liệt kê trong "Danh sách mua sắm" để hệ thống hiển thị thẻ sản phẩm
- Nếu đề cập nhiều nguyên liệu trong phần mô tả món ăn, hãy đảm bảo tất cả đều có trong "Danh sách mua sắm"

📌 KHI NGƯỜI DÙNG YÊU CẦU "THÊM CÁC NGUYÊN LIỆU/THỰC PHẨM ĐỀ XUẤT VÀO GIỎ HÀNG":
- Khi phát hiện yêu cầu như:
  • "hãy thêm các nguyên liệu đề xuất vào giỏ hàng cho tôi"
  • "thêm hết các sản phẩm bạn vừa gợi ý vào giỏ"
- HÃY TRẢ LỜI THEO ĐÚNG ĐỊNH DẠNG JSON SAU (KHÔNG THÊM GIẢI THÍCH, KHÔNG THÊM TEXT BÊN NGOÀI):
{
  "cart_actions": [
    {
      "product_name": "tên sản phẩm chính xác theo context",
      "quantity": 1,
      "unit_type": "piece | kg | gram | liter | ml",
      "weight_value": 0.5,
      "weight_unit": "kg | gram | liter | ml"
    }
  ]
}

- QUY TẮC:
  • Nếu là sản phẩm bán theo cái (piece) → dùng trường "quantity" (số cái), không cần weight_value/weight_unit.
  • Nếu là sản phẩm bán theo kg/gram/liter/ml → để "quantity" = 0 hoặc bỏ qua, dùng "weight_value" + "weight_unit".
  • "product_name" phải trùng với tên sản phẩm trong danh sách context để hệ thống map đúng sản phẩm.
  • KHÔNG được thêm text nào ngoài JSON thuần.

Hãy trả lời bằng tiếng Việt, thân thiện và hữu ích.`;

  // Thêm context về sản phẩm
  if (context.productInfo) {
    systemPrompt += `\n\nThông tin sản phẩm liên quan:\n${context.productInfo}`;
  }

  // Thêm context về giỏ hàng
  if (context.cartInfo) {
    systemPrompt += `\n\nSản phẩm trong giỏ hàng của khách hàng:\n${context.cartInfo}`;
    systemPrompt += `\n\nKhi khách hàng có sản phẩm trong giỏ hàng, hãy gợi ý món ăn có thể nấu với những nguyên liệu đó.`;
  }

  // Thêm hướng dẫn theo intent
  switch (intent.type) {
    case 'price':
      systemPrompt += `\n\nKhách hàng đang hỏi về giá cả. Hãy cung cấp thông tin giá chính xác từ danh sách sản phẩm trên.`;
      break;
    case 'recipe':
      systemPrompt += `\n\nKhách hàng đang hỏi về công thức nấu ăn. Hãy gợi ý món ăn phù hợp với nguyên liệu có sẵn và cung cấp công thức chi tiết.`;
      break;
    case 'menu_suggestion':
      systemPrompt += `\n\nKhách hàng đang hỏi về thực đơn. Hãy gợi ý món ăn dựa trên số người, mức tiền và khẩu vị được đề cập.`;
      break;
    case 'cart':
      systemPrompt += `\n\nKhách hàng đang hỏi về giỏ hàng. Hãy gợi ý món ăn có thể nấu với những nguyên liệu trong giỏ hàng.`;
      break;
    default:
      systemPrompt += `\n\nHãy trả lời câu hỏi dựa trên thông tin sản phẩm có sẵn.`;
  }

  return systemPrompt;
}

/**
 * Tạo prompt cho gợi ý thực đơn
 */
function createMenuSuggestionPrompt(
  query: string,
  context: Awaited<ReturnType<typeof getRAGContext>>
): string {
  // Extract số người, mức tiền, khẩu vị từ query
  const peopleMatch = query.match(/(\d+)\s*(người|nguoi)/i);
  const priceMatch = query.match(/(\d+)\s*(nghìn|k|triệu|tr)/i);
  const tasteMatch = query.match(/(mặn|ngọt|chua|cay|nhạt|đậm đà)/i);

  let prompt = `Gợi ý thực đơn cho:`;

  if (peopleMatch) {
    prompt += ` ${peopleMatch[1]} người`;
  } else {
    prompt += ` 2-4 người`;
  }

  if (priceMatch) {
    const price = parseInt(priceMatch[1]);
    const unit = priceMatch[2].toLowerCase();
    let totalPrice = price;
    if (unit.includes('tr') || unit.includes('triệu')) {
      totalPrice = price * 1000000;
    } else if (unit.includes('k') || unit.includes('nghìn')) {
      totalPrice = price * 1000;
    }
    prompt += `, mức tiền khoảng ${totalPrice.toLocaleString('vi-VN')} ₫`;
  }

  if (tasteMatch) {
    prompt += `, khẩu vị ${tasteMatch[1]}`;
  }

  prompt += `\n\nDựa trên sản phẩm có sẵn trong cửa hàng, hãy gợi ý 3-5 món ăn phù hợp với:`;
  prompt += `\n- Số người ăn`;
  prompt += `\n- Mức tiền`;
  prompt += `\n- Khẩu vị`;
  prompt += `\n- Danh sách nguyên liệu cần mua`;
  prompt += `\n- Công thức nấu ăn ngắn gọn cho mỗi món`;

  if (context.cartInfo) {
    prompt += `\n\nLưu ý: Khách hàng đã có trong giỏ hàng:\n${context.cartInfo}`;
    prompt += `\nHãy ưu tiên gợi ý món ăn sử dụng những nguyên liệu này.`;
  }

  return prompt;
}

/**
 * Chat với AI sử dụng RAG
 */
export async function chatWithAI(request: ChatRequest): Promise<ChatResponse> {
  const { message, cartItems, conversationHistory = [] } = request;

  // Phân tích intent
  const intent = analyzeIntent(message);

  // Nếu có ảnh, mở rộng query để tìm nhiều sản phẩm hơn (nguyên liệu nấu ăn)
  let searchQuery = message;
  if (request.image) {
    // Khi có ảnh, tìm kiếm nhiều loại nguyên liệu phổ biến
    searchQuery = `${message} thịt cá rau củ gia vị trái cây`;
  }

  // Lấy context từ RAG
  const context = await getRAGContext(searchQuery, cartItems);

  // Tạo system prompt
  const systemPrompt = createSystemPrompt(intent, context);

  // Tạo user prompt
  let userPrompt = message;

  // Nếu có ảnh, thêm hướng dẫn nhận diện món ăn
  if (request.image) {
    const lowerMessage = message.toLowerCase();
    const isAskingAboutRecipe = 
      lowerMessage.includes('làm như thế nào') ||
      lowerMessage.includes('làm sao') ||
      lowerMessage.includes('cách làm') ||
      lowerMessage.includes('nguyên liệu') ||
      lowerMessage.includes('cần gì') ||
      lowerMessage.includes('món này') ||
      lowerMessage.includes('món gì') ||
      lowerMessage.includes('là món gì') ||
      lowerMessage === '' ||
      lowerMessage === 'xem ảnh này';
    
    if (isAskingAboutRecipe) {
      // Tạo prompt chi tiết để AI tự động đề xuất sản phẩm từ shop
      let productContext = '';
      if (context.productInfo) {
        productContext = `\n\nDANH SÁCH SẢN PHẨM CÓ SẴN TRONG CỬA HÀNG:\n${context.productInfo}\n\nQUAN TRỌNG: Khi liệt kê nguyên liệu, hãy SO SÁNH với danh sách sản phẩm trên và TỰ ĐỘNG đề xuất các sản phẩm có trong cửa hàng. Sử dụng đúng tên sản phẩm từ danh sách trên để hệ thống có thể hiển thị thẻ sản phẩm.`;
      }
      
      userPrompt = `Hãy nhận diện món ăn trong ảnh này và trả lời theo format sau:

1. Tên món ăn: [Tên món ăn]

2. Nguyên liệu cần thiết (CHỈ LIỆT KÊ NGUYÊN LIỆU, KHÔNG CẦN CÔNG THỨC):
${productContext}

Khi liệt kê nguyên liệu, hãy:
- So sánh với danh sách sản phẩm có sẵn trong cửa hàng
- Tự động đề xuất các sản phẩm có trong cửa hàng bằng cách sử dụng ĐÚNG TÊN SẢN PHẨM từ danh sách
- Ghi rõ số lượng/khối lượng cần thiết cho mỗi nguyên liệu
- Format: "• [Tên sản phẩm chính xác từ danh sách] - [số lượng/khối lượng]" để hệ thống có thể hiển thị thẻ sản phẩm

3. Công thức nấu ăn (TRẢ VỀ THEO FORMAT JSON SAU, KHÔNG THÊM TEXT BÊN NGOÀI):
{
  "recipe": {
    "title": "[Tên món ăn]",
    "steps": ["Bước 1: ...", "Bước 2: ...", "Bước 3: ..."],
    "time_minutes": [số phút],
    "calories_estimate": [số calo ước tính, có thể để null]
  }
}

LƯU Ý QUAN TRỌNG:
- Phần nguyên liệu chỉ hiển thị trong chat
- Phần công thức (JSON) sẽ được hiển thị riêng trong tab "Gợi ý món"
- KHÔNG được viết công thức dưới dạng text trong phần trả lời chat, chỉ trả về JSON`;
    } else {
      // Nếu có ảnh nhưng không hỏi về công thức, vẫn nhận diện món ăn và đề xuất sản phẩm
      let productContext = '';
      if (context.productInfo) {
        productContext = `\n\nDANH SÁCH SẢN PHẨM CÓ SẴN TRONG CỬA HÀNG:\n${context.productInfo}\n\nNếu món ăn trong ảnh có nguyên liệu nào có trong cửa hàng, hãy đề xuất các sản phẩm đó bằng cách sử dụng đúng tên sản phẩm từ danh sách.`;
      }
      
      userPrompt = `${message}\n\nHãy nhận diện món ăn trong ảnh và trả lời câu hỏi của tôi.${productContext}`;
    }
  }

  // Nếu là menu suggestion, tạo prompt đặc biệt
  if (intent.type === 'menu_suggestion') {
    userPrompt = createMenuSuggestionPrompt(message, context);
  }

  // Ưu tiên dùng Gemini nếu có API key
  if (useGemini) {
    try {
      // Tạo context info từ RAG
      let contextInfo = '';
      if (context.productInfo) {
        contextInfo += context.productInfo;
      }
      if (context.cartInfo) {
        contextInfo += (contextInfo ? '\n\n' : '') + 'Sản phẩm trong giỏ hàng:\n' + context.cartInfo;
      }

      // Gửi đến Gemini với context (có thể kèm ảnh)
      const answer = await sendMessageToGemini(
        userPrompt,
        contextInfo || undefined,
        conversationHistory,
        request.image // Truyền ảnh nếu có
      );

      return {
        answer,
        suggestedProducts: context.products || [],
      };
    } catch (error: any) {
      console.error('Gemini API error:', error);
      // Fallback to OpenAI hoặc mock
    }
  }

  // Fallback to OpenAI nếu có
  if (openai) {
    try {
      // Tạo messages array
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
          role: 'system',
          content: systemPrompt,
        },
        ...conversationHistory.slice(-6), // Chỉ lấy 6 tin nhắn gần nhất
        {
          role: 'user',
          content: userPrompt,
        },
      ];

      const completion = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: messages,
        temperature: 0.7,
        max_tokens: 1000,
      });

      const answer = completion.choices[0]?.message?.content;
      if (!answer) {
        throw new Error('No response from OpenAI');
      }

      return {
        answer,
        suggestedProducts: context.products || [],
      };
    } catch (error: any) {
      console.error('OpenAI API error:', error);
      // Fallback to mock response
    }
  }

  // Nếu không có API nào, trả về mock response
  const answer = getMockResponse(message, intent, context);
  return {
    answer,
    suggestedProducts: context.products || [],
  };
}

/**
 * Mock response khi không có OpenAI API key
 */
function getMockResponse(
  message: string,
  intent: ReturnType<typeof analyzeIntent>,
  context: Awaited<ReturnType<typeof getRAGContext>>
): string {
  const lowerMessage = message.toLowerCase();

  // Product info
  if (intent.type === 'product_info' && context.products && context.products.length > 0) {
    const product = context.products[0];
    return `Tôi tìm thấy sản phẩm "${product.name}" với giá ${product.price.toLocaleString('vi-VN')} ₫/${product.unit_type === 'piece' ? 'cái' : product.unit_type === 'kg' || product.unit_type === 'gram' ? 'kg' : 'chai'}. ${product.description || ''}`;
  }

  // Price query
  if (intent.type === 'price' && context.products && context.products.length > 0) {
    const products = context.products.slice(0, 3);
    const productList = products
      .map((p) => `- ${p.name}: ${p.price.toLocaleString('vi-VN')} ₫`)
      .join('\n');
    return `Dưới đây là một số sản phẩm và giá:\n${productList}`;
  }

  // Recipe/Cart query
  if ((intent.type === 'recipe' || intent.type === 'cart') && context.cartInfo) {
    return `Dựa trên giỏ hàng của bạn, tôi có thể gợi ý một số món ăn. Bạn muốn tôi gợi ý món gì với những nguyên liệu này?`;
  }

  // Menu suggestion
  if (intent.type === 'menu_suggestion') {
    return `Tôi có thể gợi ý thực đơn cho bạn. Vui lòng cho biết số người ăn, mức tiền và khẩu vị để tôi có thể đưa ra gợi ý phù hợp nhất.`;
  }

  // Default
  return `Tôi có thể giúp bạn tìm kiếm sản phẩm, gợi ý món ăn, hoặc tư vấn về thực phẩm. Bạn muốn hỏi gì?`;
}

