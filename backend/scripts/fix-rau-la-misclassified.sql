-- Script sửa các sản phẩm rau lá bị phân loại nhầm vào "Củ, quả"
-- Chạy script này để cập nhật lại sub_category cho các rau lá bị nhầm

USE GroceryAI;
GO

PRINT '=== SỬA PHÂN LOẠI RAU LÁ BỊ NHẦM ===';
GO

-- Cập nhật lại các sản phẩm rau lá về đúng sub_category "Rau lá"
UPDATE Products 
SET sub_category = N'Rau lá'
WHERE (
    -- Rau đay
    name LIKE N'%Rau đay%'
    -- Rau diếp cá
    OR name LIKE N'%Rau diếp cá%'
    -- Rau má
    OR name LIKE N'%Rau má%'
    -- Rau ngót
    OR name LIKE N'%Rau ngót%'
    -- Ngò gai
    OR name LIKE N'%Ngò gai%'
    -- Húng quế
    OR name LIKE N'%Húng quế%'
)
AND (
    -- Chỉ cập nhật nếu đang ở sub_category sai hoặc NULL
    sub_category IS NULL 
    OR sub_category = N'Củ, quả'
    OR sub_category = ''
);

GO

-- Kiểm tra kết quả
SELECT 
    name,
    category,
    sub_category,
    tags
FROM Products
WHERE (
    name LIKE N'%Rau đay%'
    OR name LIKE N'%Rau diếp cá%'
    OR name LIKE N'%Rau má%'
    OR name LIKE N'%Rau ngót%'
    OR name LIKE N'%Ngò gai%'
    OR name LIKE N'%Húng quế%'
)
ORDER BY name;

GO

PRINT 'Hoàn thành sửa phân loại rau lá!';
GO

