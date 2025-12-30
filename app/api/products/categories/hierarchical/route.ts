import { NextRequest, NextResponse } from 'next/server';
import { getDbConnection } from '@/lib/db';
import sql from 'mssql';

// Define category structure - map to actual categories in database
const CATEGORY_STRUCTURE = [
  {
    main: 'THỊT, CÁ, TRỨNG, HẢI SẢN',
    subs: ['Thịt heo', 'Thịt bò', 'Thịt gà, vịt', 'Cá, hải sản', 'Trứng gà, vịt, cút'],
    mainCategories: ['Thịt', 'Hải sản'] // Map to possible category values in DB
  },
  {
    main: 'RAU, CỦ, NẤM, TRÁI CÂY',
    subs: ['Trái cây', 'Rau lá', 'Củ, quả', 'Nấm các loại'],
    mainCategories: ['Rau củ', 'Trái cây', 'Rau, Củ, Nấm, Trái cây']
  },
  {
    main: 'DẦU ĂN, NƯỚC CHẤM, GIA VỊ',
    subs: [],
    mainCategories: ['Gia vị']
  },
  {
    main: 'GẠO, BỘT, ĐỒ KHÔ',
    subs: [],
    mainCategories: ['Thực phẩm khô']
  },
];

export async function GET(request: NextRequest) {
  try {
    const pool = await getDbConnection();
    
    // Get all products with category and sub_category
    const result = await pool
      .request()
      .query(`
        SELECT 
          category,
          sub_category,
          COUNT(*) as product_count
        FROM Products
        WHERE category IS NOT NULL AND category != ''
        GROUP BY category, sub_category
      `);

    // Create a map of category counts
    const categoryMap = new Map<string, number>();
    const subCategoryMap = new Map<string, number>();
    
    result.recordset.forEach((row: any) => {
      const category = row.category || '';
      const subCategory = row.sub_category || '';
      const count = row.product_count;
      
      // Count main category
      if (category) {
        categoryMap.set(category, (categoryMap.get(category) || 0) + count);
      }
      
      // Count sub category
      if (subCategory) {
        subCategoryMap.set(subCategory, (subCategoryMap.get(subCategory) || 0) + count);
      }
    });

    // Build hierarchical structure
    const hierarchicalCategories = CATEGORY_STRUCTURE.map((struct) => {
      // Sum counts from all matching main categories
      let mainCount = 0;
      struct.mainCategories.forEach((mainCat) => {
        mainCount += categoryMap.get(mainCat) || 0;
      });
      
      const subs = struct.subs.map((sub) => ({
        name: sub,
        count: subCategoryMap.get(sub) || 0,
      }));

      return {
        main: struct.main,
        mainCategory: struct.mainCategories[0], // Use first as primary
        count: mainCount,
        subs: subs,
      };
    });

    // Add any other categories that don't match the structure
    const allCategories = Array.from(categoryMap.keys());
    const structuredMainCategories = new Set<string>();
    CATEGORY_STRUCTURE.forEach(s => {
      s.mainCategories.forEach(mc => structuredMainCategories.add(mc));
    });
    const otherCategories = allCategories.filter(cat => !structuredMainCategories.has(cat));
    
    otherCategories.forEach((category) => {
      hierarchicalCategories.push({
        main: category,
        mainCategory: category,
        count: categoryMap.get(category) || 0,
        subs: [],
      });
    });

    return NextResponse.json({ categories: hierarchicalCategories }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching hierarchical categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories', details: error.message },
      { status: 500 }
    );
  }
}

