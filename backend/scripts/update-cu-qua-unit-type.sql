-- Script cập nhật unit_type cho các sản phẩm củ quả thành 'kg'
-- Chạy script này để đảm bảo các sản phẩm củ quả có unit_type là 'kg'

USE GroceryAI;
GO

PRINT '=== CẬP NHẬT UNIT_TYPE CHO CỦ QUẢ ===';
GO

-- Cập nhật unit_type thành 'kg' cho các sản phẩm củ quả
UPDATE Products 
SET unit_type = N'kg',
    base_unit_price = price  -- Giữ nguyên giá hiện tại làm base_unit_price
WHERE sub_category = N'Củ, quả'
AND (unit_type IS NULL OR unit_type = N'piece' OR unit_type = '');

GO

-- Kiểm tra kết quả
SELECT 
    name,
    category,
    sub_category,
    unit_type,
    price,
    base_unit_price
FROM Products
WHERE sub_category = N'Củ, quả'
ORDER BY name;

GO

PRINT 'Hoàn thành cập nhật unit_type cho củ quả!';
GO

