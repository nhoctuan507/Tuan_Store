import { NextRequest, NextResponse } from 'next/server';
import { getRecipeSuggestions } from '@/lib/openai';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ingredients } = body;

    if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
      return NextResponse.json(
        { error: 'Invalid ingredients array' },
        { status: 400 }
      );
    }

    const recipes = await getRecipeSuggestions(ingredients);

    return NextResponse.json({ recipes }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching recipes:', error);
    return NextResponse.json(
      { error: 'Failed to fetch recipes', details: error.message },
      { status: 500 }
    );
  }
}

