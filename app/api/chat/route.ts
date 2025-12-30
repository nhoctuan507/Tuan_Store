import { NextRequest, NextResponse } from 'next/server';
import { chatWithAI, ChatRequest } from '@/backend/lib/chat-service';
import { CartItem } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, image, cartItems, conversationHistory } = body;

    if ((!message || typeof message !== 'string' || message.trim().length === 0) && !image) {
      return NextResponse.json(
        { error: 'Message or image is required' },
        { status: 400 }
      );
    }

    // Validate cartItems if provided
    let validatedCartItems: CartItem[] | undefined;
    if (cartItems && Array.isArray(cartItems)) {
      validatedCartItems = cartItems.filter(
        (item: any) => item && typeof item.productId === 'number'
      ) as CartItem[];
    }

    // Validate conversationHistory if provided
    let validatedHistory = undefined;
    if (conversationHistory && Array.isArray(conversationHistory)) {
      validatedHistory = conversationHistory
        .filter(
          (msg: any) =>
            msg &&
            (msg.role === 'user' || msg.role === 'assistant') &&
            typeof msg.content === 'string'
        )
        .slice(-10); // Limit to last 10 messages
    }

    const chatRequest: ChatRequest = {
      message: message ? message.trim() : '',
      image: image || undefined, // Thêm ảnh vào request
      cartItems: validatedCartItems,
      conversationHistory: validatedHistory,
    };

    const chatResponse = await chatWithAI(chatRequest);

    return NextResponse.json(
      {
        response: chatResponse.answer,
        products: chatResponse.suggestedProducts || [],
        message: chatRequest.message,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error in chat API:', error);
    return NextResponse.json(
      {
        error: 'Failed to process chat message',
        details: error.message || 'Unknown error',
      },
      { status: 500 }
    );
  }
}

