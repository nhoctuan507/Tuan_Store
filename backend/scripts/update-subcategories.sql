-- Script cập nhật sub_category cho các sản phẩm dựa trên category và tags
USE GroceryAI;
GO

PRINT '=== CẬP NHẬT SUB_CATEGORY ===';
GO

-- 1. Thịt heo
UPDATE Products 
SET sub_category = N'Thịt heo'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Thịt' OR category = N'Thịt, Cá, Trứng, Hải sản'
)
AND (
    name LIKE N'%Thịt heo%'
    OR name LIKE N'%Thịt lợn%'
    OR name LIKE N'%Ba chỉ%'
    OR name LIKE N'%Sườn heo%'
    OR name LIKE N'%Thịt nạc%'
    OR tags LIKE N'%Thịt heo%'
    OR tags LIKE N'%Thịt lợn%'
);
GO

-- 2. Thịt bò
UPDATE Products 
SET sub_category = N'Thịt bò'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Thịt' OR category = N'Thịt, Cá, Trứng, Hải sản'
)
AND (
    name LIKE N'%Thịt bò%'
    OR tags LIKE N'%Thịt bò%'
);
GO

-- 3. Thịt gà, vịt
UPDATE Products 
SET sub_category = N'Thịt gà, vịt'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Thịt' OR category = N'Thịt, Cá, Trứng, Hải sản'
)
AND (
    name LIKE N'%Thịt gà%'
    OR name LIKE N'%Thịt vịt%'
    OR name LIKE N'%Gà%'
    OR name LIKE N'%Vịt%'
    OR tags LIKE N'%Thịt gà%'
    OR tags LIKE N'%Thịt vịt%'
);
GO

-- 4. Cá, hải sản (phải chạy trước các sub-category khác của Hải sản)
UPDATE Products 
SET sub_category = N'Cá, hải sản'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Hải sản' 
    OR category = N'Thịt, Cá, Trứng, Hải sản'
    OR tags LIKE N'%Cá%'
    OR tags LIKE N'%Hải sản%'
)
AND (
    name LIKE N'%Cá%'
    OR name LIKE N'%Tôm%'
    OR name LIKE N'%Cua%'
    OR name LIKE N'%Ghẹ%'
    OR name LIKE N'%Mực%'
    OR name LIKE N'%Bạch tuộc%'
    OR name LIKE N'%Nghêu%'
    OR name LIKE N'%Sò%'
    OR name LIKE N'%Ốc%'
    OR name LIKE N'%Tôm%'
    OR name LIKE N'%Cua%'
    OR name LIKE N'%Ghẹ%'
    OR name LIKE N'%Mực%'
    OR name LIKE N'%Bạch tuộc%'
    OR name LIKE N'%Nghêu%'
    OR name LIKE N'%Sò%'
    OR name LIKE N'%Ốc%'
);
GO

-- 5. Trứng gà, vịt, cút
UPDATE Products 
SET sub_category = N'Trứng gà, vịt, cút'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Thịt, Cá, Trứng, Hải sản'
)
AND (
    name LIKE N'%Trứng%'
    OR tags LIKE N'%Trứng%'
);
GO

-- 6. Trái cây
UPDATE Products 
SET sub_category = N'Trái cây'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Trái cây' OR category = N'Rau, Củ, Nấm, Trái cây'
)
AND (
    name LIKE N'%Chuối%'
    OR name LIKE N'%Bưởi%'
    OR name LIKE N'%Cam%'
    OR name LIKE N'%Quýt%'
    OR name LIKE N'%Táo%'
    OR name LIKE N'%Ổi%'
    OR name LIKE N'%Xoài%'
    OR name LIKE N'%Dưa hấu%'
    OR name LIKE N'%Dưa lưới%'
    OR name LIKE N'%Thanh long%'
    OR name LIKE N'%Nhãn%'
    OR name LIKE N'%Vải%'
    OR name LIKE N'%Mít%'
    OR name LIKE N'%Sầu riêng%'
    OR name LIKE N'%Dứa%'
    OR name LIKE N'%Chôm chôm%'
    OR tags LIKE N'%Trái cây%'
);
GO

-- 7. Rau lá (phải chạy trước Củ, quả để ưu tiên)
UPDATE Products 
SET sub_category = N'Rau lá'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Rau củ' OR category = N'Rau, Củ, Nấm, Trái cây'
)
AND (
    -- Rau cải các loại
    name LIKE N'%Rau cải%'
    OR name LIKE N'%Rau cải ngọt%'
    OR name LIKE N'%Rau cải xanh%'
    OR name LIKE N'%Rau cải thìa%'
    OR name LIKE N'%Rau cải bẹ%'
    OR name LIKE N'%Rau cải chíp%'
    OR name LIKE N'%Rau cải bắp%'
    OR name LIKE N'%Rau cải thảo%'
    OR name LIKE N'%Rau cải xoong%'
    OR name LIKE N'%Rau cải canh%'
    OR name LIKE N'%Rau cải cúc%'
    -- Rau lá khác
    OR name LIKE N'%Rau muống%'
    OR name LIKE N'%Rau dền%'
    OR name LIKE N'%Rau mồng tơi%'
    OR name LIKE N'%Rau lang%'
    OR name LIKE N'%Rau đay%'
    OR name LIKE N'%Rau diếp cá%'
    OR name LIKE N'%Rau má%'
    OR name LIKE N'%Rau ngót%'
    OR name LIKE N'%Rau thơm%'
    OR name LIKE N'%Xà lách%'
    OR name LIKE N'%Rau xanh%'
    -- Rau thơm, gia vị lá
    OR name LIKE N'%Hành lá%'
    OR name LIKE N'%Húng quế%'
    OR name LIKE N'%Ngò gai%'
    OR name LIKE N'%Ngò%'
    OR name LIKE N'%Rau mùi%'
    OR name LIKE N'%Rau thơm%'
    OR tags LIKE N'%Rau lá%'
    OR tags LIKE N'%Rau cải%'
);
GO

-- 8. Củ, quả (chỉ những sản phẩm không phải rau lá và không phải trái cây)
UPDATE Products 
SET sub_category = N'Củ, quả'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Rau củ' OR category = N'Rau, Củ, Nấm, Trái cây'
)
AND (
    -- Các loại củ
    name LIKE N'%Khoai tây%'
    OR name LIKE N'%Khoai lang%'
    OR name LIKE N'%Khoai môn%'
    OR name LIKE N'%Khoai sọ%'
    OR name LIKE N'%Củ cải%'
    OR name LIKE N'%Củ dền%'
    OR name LIKE N'%Củ đậu%'
    OR name LIKE N'%Hành tây%'
    OR name LIKE N'%Tỏi%'
    OR name LIKE N'%Gừng%'
    OR name LIKE N'%Nghệ%'
    OR name LIKE N'%Riềng%'
    OR name LIKE N'%Su hào%'
    -- Các loại quả/rau quả
    OR name LIKE N'%Bắp cải%'
    OR name LIKE N'%Bí đỏ%'
    OR name LIKE N'%Bí xanh%'
    OR name LIKE N'%Bí ngô%'
    OR name LIKE N'%Cà chua%'
    OR name LIKE N'%Cà rốt%'
    OR name LIKE N'%Cà tím%'
    OR name LIKE N'%Mướp%'
    OR name LIKE N'%Mướp đắng%'
    OR name LIKE N'%Bầu%'
    OR name LIKE N'%Bí%'
    -- Ớt các loại
    OR name LIKE N'%Ớt%'
    OR name LIKE N'%Ớt chuông%'
    OR name LIKE N'%Ớt hiểm%'
    -- Đậu các loại (đậu quả)
    OR name LIKE N'%Đậu bắp%'
    OR name LIKE N'%Đậu que%'
    OR name LIKE N'%Đậu đũa%'
    OR name LIKE N'%Đậu Hà Lan%'
    OR name LIKE N'%Đậu cove%'
    OR name LIKE N'%Đậu phộng%'
    OR name LIKE N'%Đậu xanh%'
    OR name LIKE N'%Đậu đen%'
    OR name LIKE N'%Đậu đỏ%'
    OR name LIKE N'%Đậu nành%'
    -- Bắp/Ngô
    OR name LIKE N'%Bắp%'
    OR name LIKE N'%Ngô%'
    OR tags LIKE N'%Củ%'
    OR tags LIKE N'%Quả%'
)
AND (
    -- Loại trừ rau lá (đã được phân loại ở trên)
    name NOT LIKE N'%Rau muống%'
    AND name NOT LIKE N'%Rau cải%'
    AND name NOT LIKE N'%Rau dền%'
    AND name NOT LIKE N'%Rau mồng tơi%'
    AND name NOT LIKE N'%Rau lang%'
    AND name NOT LIKE N'%Rau đay%'
    AND name NOT LIKE N'%Rau diếp cá%'
    AND name NOT LIKE N'%Rau má%'
    AND name NOT LIKE N'%Rau ngót%'
    AND name NOT LIKE N'%Rau thơm%'
    AND name NOT LIKE N'%Xà lách%'
    AND name NOT LIKE N'%Rau xanh%'
    AND name NOT LIKE N'%Hành lá%'
    AND name NOT LIKE N'%Húng quế%'
    AND name NOT LIKE N'%Ngò gai%'
    AND name NOT LIKE N'%Ngò%'
    AND name NOT LIKE N'%Rau mùi%'
);
GO

-- 9. Nấm các loại
UPDATE Products 
SET sub_category = N'Nấm các loại'
WHERE (sub_category IS NULL OR sub_category = '')
AND (
    category = N'Rau, Củ, Nấm, Trái cây'
)
AND (
    name LIKE N'%Nấm%'
    OR tags LIKE N'%Nấm%'
);
GO

PRINT '=== KẾT QUẢ ===';
GO

-- Kiểm tra kết quả
SELECT 
    category,
    sub_category,
    COUNT(*) as product_count
FROM Products
WHERE category IS NOT NULL AND category != ''
GROUP BY category, sub_category
ORDER BY category, sub_category;
GO

PRINT 'Hoàn thành cập nhật sub_category!';
GO

