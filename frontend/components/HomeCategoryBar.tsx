'use client';

import React from 'react';

interface CategoryItem {
  key: string;
  label: string;
  icon: string; // image URL
  category?: string; // tên category trong DB (nếu filter theo category)
  subCategory?: string; // tên sub_category trong DB (nếu filter theo sub_category)
}

interface HomeCategoryBarProps {
  onSelectCategory?: (category: string) => void;
  onSelectSubCategory?: (subCategory: string) => void;
}

const CATEGORIES: CategoryItem[] = [
  {
    key: 'thit-bo',
    label: 'Thịt bò',
    icon: '/icons/Thit-bo.png',
    subCategory: 'Thịt bò',
  },
  {
    key: 'thit-heo',
    label: 'Thịt heo',
    icon: '/icons/thit-heo.png',
    subCategory: 'Thịt heo',
  },
  {
    key: 'thit-ga',
    label: 'Thịt gà',
    icon: '/icons/thit-ga.png',
    subCategory: 'Thịt gà, vịt',
  },
  {
    key: 'ca-hai-san',
    label: 'Cá / Hải sản',
    icon: '/icons/ca.png',
    subCategory: 'Cá, hải sản',
  },
  {
    key: 'rau-xanh',
    label: 'Rau xanh',
    icon: '/icons/rau-xanh.png',
    subCategory: 'Rau lá',
  },
  {
    key: 'cu-qua',
    label: 'Củ quả',
    icon: '/icons/cu_qua.png',
    subCategory: 'Củ, quả',
  },
  {
    key: 'trai-cay',
    label: 'Trái cây',
    icon: '/icons/Trai_cay.png',
    subCategory: 'Trái cây',
  },
  {
    key: 'thuc-uong',
    label: 'Thức uống',
    // Đặt file icon vào public/icons/thuc-uong.png
    icon: '/icons/thuc-uong.png',
    category: 'Đồ uống',
  },
  {
    key: 'gia-vi',
    label: 'Gia vị',
    icon: '/icons/Gia_vi.png',
    category: 'Gia vị',
  },
  {
    key: 'gao-bot',
    label: 'Gạo & Bột',
    icon: '/icons/gao.png',
    category: 'Gạo, Bột, Đồ khô',
  },
];

const HomeCategoryBar: React.FC<HomeCategoryBarProps> = ({
  onSelectCategory,
  onSelectSubCategory,
}) => {
  return (
    <div className="mt-3">
      <div className="flex gap-3 overflow-x-auto pb-2">
        {CATEGORIES.map((cat) => (
          <div
            key={cat.key}
            className="flex-shrink-0 w-24 sm:w-28 flex flex-col items-center justify-center bg-white rounded-[14px] shadow-sm border border-gray-200 px-2.5 py-2 transition-all duration-150 hover:scale-[1.02] hover:shadow-sm hover:border-green-300 hover:bg-[#E9F7EC] cursor-pointer"
            onClick={() => {
              if (cat.subCategory && onSelectSubCategory) {
                onSelectSubCategory(cat.subCategory);
              } else if (cat.category && onSelectCategory) {
                onSelectCategory(cat.category);
              }
            }}
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 mb-1.5 flex items-center justify-center">
              <img
                src={cat.icon}
                alt={cat.label}
                className="w-full h-full object-contain"
                loading="lazy"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://via.placeholder.com/64x64.png?text=+';
                }}
              />
            </div>
            <p className="text-sm sm:text-[15px] font-semibold text-gray-800 text-center leading-snug">
              {cat.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HomeCategoryBar;


