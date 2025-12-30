import OpenAI from 'openai';

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })
  : null;

export interface Recipe {
  title: string;
  used_ingredients: string[];
  additional_ingredients: string[];
  steps: string[];
  time_minutes: number;
  calories_estimate?: number;
}

export async function getRecipeSuggestions(
  ingredients: string[]
): Promise<Recipe[]> {
  if (!openai) {
    // Mock response for development
    return getMockRecipes(ingredients);
  }

  try {
    const prompt = `You are a Vietnamese chef. Given these ingredients: ${ingredients.join(', ')}, return 3 suggested dishes in JSON format with the following structure:
{
  "recipes": [
    {
      "title": "Dish name in Vietnamese",
      "used_ingredients": ["ingredient1", "ingredient2"],
      "additional_ingredients": ["ingredient3", "ingredient4"],
      "steps": ["step1", "step2", "step3"],
      "time_minutes": 30,
      "calories_estimate": 350
    }
  ]
}

Return ONLY valid JSON, no additional text.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful Vietnamese cooking assistant. Always respond with valid JSON only.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    // Parse JSON response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid JSON response');
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return parsed.recipes || [];
  } catch (error) {
    console.error('OpenAI API error:', error);
    // Fallback to mock
    return getMockRecipes(ingredients);
  }
}

function getMockRecipes(ingredients: string[]): Recipe[] {
  const mockRecipes: Recipe[] = [
    {
      title: `Món xào với ${ingredients[0] || 'nguyên liệu'}`,
      used_ingredients: ingredients.slice(0, 2),
      additional_ingredients: ['Hành tây', 'Tỏi', 'Nước mắm'],
      steps: [
        'Rửa sạch và cắt nhỏ nguyên liệu',
        'Phi thơm tỏi và hành tây',
        'Xào nguyên liệu chính với lửa lớn',
        'Nêm nếm gia vị vừa ăn',
        'Trình bày và thưởng thức',
      ],
      time_minutes: 20,
      calories_estimate: 250,
    },
    {
      title: `Canh ${ingredients[0] || 'rau củ'}`,
      used_ingredients: ingredients.slice(0, 1),
      additional_ingredients: ['Nước dùng', 'Hành lá', 'Gia vị'],
      steps: [
        'Chuẩn bị nước dùng',
        'Cho nguyên liệu vào nấu',
        'Nêm nếm và thêm hành lá',
        'Tắt bếp và dùng nóng',
      ],
      time_minutes: 15,
      calories_estimate: 150,
    },
    {
      title: `Salad ${ingredients.join(' và ')}`,
      used_ingredients: ingredients,
      additional_ingredients: ['Dầu giấm', 'Rau thơm'],
      steps: [
        'Rửa sạch và cắt nhỏ tất cả nguyên liệu',
        'Trộn đều với dầu giấm',
        'Thêm rau thơm và trang trí',
        'Dùng ngay để giữ độ giòn',
      ],
      time_minutes: 10,
      calories_estimate: 180,
    },
  ];

  return mockRecipes;
}

