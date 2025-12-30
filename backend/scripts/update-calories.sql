-- Update calories_per_100g for products based on their category and subcategory
USE GroceryAI;
GO

-- Đảm bảo cột calories_per_100g đã tồn tại
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'calories_per_100g')
BEGIN
    ALTER TABLE Products ADD calories_per_100g DECIMAL(10,2) NULL;
    PRINT 'Added calories_per_100g column to Products table';
END
GO

-- Cập nhật calo cho các loại sản phẩm theo category và sub_category

-- THỊT BÒ
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%thăn%' OR name LIKE '%nạc%' THEN 250  -- Thịt bò thăn/nạc: 250 calo/100g
    WHEN name LIKE '%gân%' THEN 180  -- Thịt bò gân: 180 calo/100g
    WHEN name LIKE '%bắp%' THEN 200  -- Thịt bò bắp: 200 calo/100g
    WHEN name LIKE '%ba chỉ%' OR name LIKE '%ba chi%' THEN 300  -- Thịt bò ba chỉ: 300 calo/100g
    ELSE 250  -- Mặc định thịt bò: 250 calo/100g
END
WHERE (category LIKE '%Thịt%' OR category LIKE '%Thit%') 
  AND (name LIKE '%bò%' OR name LIKE '%bo%' OR sub_category LIKE '%Bò%' OR sub_category LIKE '%Bo%')
  AND calories_per_100g IS NULL;
GO

-- THỊT HEO
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%thăn%' OR name LIKE '%nạc%' THEN 143  -- Thịt heo thăn/nạc: 143 calo/100g
    WHEN name LIKE '%ba chỉ%' OR name LIKE '%ba chi%' THEN 260  -- Thịt heo ba chỉ: 260 calo/100g
    WHEN name LIKE '%sườn%' OR name LIKE '%suon%' THEN 200  -- Thịt heo sườn: 200 calo/100g
    WHEN name LIKE '%vai%' THEN 180  -- Thịt heo vai: 180 calo/100g
    ELSE 200  -- Mặc định thịt heo: 200 calo/100g
END
WHERE (category LIKE '%Thịt%' OR category LIKE '%Thit%') 
  AND (name LIKE '%heo%' OR name LIKE '%lợn%' OR name LIKE '%lon%' OR sub_category LIKE '%Heo%' OR sub_category LIKE '%Lợn%')
  AND calories_per_100g IS NULL;
GO

-- THỊT GÀ
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%ức%' OR name LIKE '%uc%' THEN 165  -- Ức gà: 165 calo/100g
    WHEN name LIKE '%đùi%' OR name LIKE '%dui%' THEN 180  -- Đùi gà: 180 calo/100g
    WHEN name LIKE '%cánh%' OR name LIKE '%canh%' THEN 200  -- Cánh gà: 200 calo/100g
    WHEN name LIKE '%thăn%' OR name LIKE '%nạc%' THEN 165  -- Thịt gà thăn/nạc: 165 calo/100g
    ELSE 180  -- Mặc định thịt gà: 180 calo/100g
END
WHERE (category LIKE '%Thịt%' OR category LIKE '%Thit%') 
  AND (name LIKE '%gà%' OR name LIKE '%ga%' OR sub_category LIKE '%Gà%' OR sub_category LIKE '%Ga%')
  AND calories_per_100g IS NULL;
GO

-- CÁ VÀ HẢI SẢN
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%cá hồi%' OR name LIKE '%ca hoi%' THEN 208  -- Cá hồi: 208 calo/100g
    WHEN name LIKE '%cá basa%' OR name LIKE '%basa%' THEN 90  -- Cá basa: 90 calo/100g
    WHEN name LIKE '%cá tra%' OR name LIKE '%ca tra%' THEN 90  -- Cá tra: 90 calo/100g
    WHEN name LIKE '%tôm%' OR name LIKE '%tom%' THEN 85  -- Tôm: 85 calo/100g
    WHEN name LIKE '%cua%' THEN 87  -- Cua: 87 calo/100g
    WHEN name LIKE '%mực%' OR name LIKE '%muc%' THEN 78  -- Mực: 78 calo/100g
    ELSE 100  -- Mặc định cá/hải sản: 100 calo/100g
END
WHERE (category LIKE '%Cá%' OR category LIKE '%Ca%' OR category LIKE '%Hải sản%' OR category LIKE '%Hai san%' 
       OR sub_category LIKE '%Cá%' OR sub_category LIKE '%Ca%' OR sub_category LIKE '%Hải sản%' OR sub_category LIKE '%Hai san%')
  AND calories_per_100g IS NULL;
GO

-- RAU XANH
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%rau muống%' OR name LIKE '%muống%' THEN 23  -- Rau muống: 23 calo/100g
    WHEN name LIKE '%rau cải%' OR name LIKE '%cải ngọt%' OR name LIKE '%cải xanh%' THEN 25  -- Rau cải: 25 calo/100g
    WHEN name LIKE '%rau lang%' OR name LIKE '%rau mồng tơi%' THEN 20  -- Rau lang/mồng tơi: 20 calo/100g
    WHEN name LIKE '%xà lách%' OR name LIKE '%xa lach%' OR name LIKE '%salad%' THEN 15  -- Xà lách: 15 calo/100g
    WHEN name LIKE '%rau thơm%' OR name LIKE '%hành lá%' OR name LIKE '%ngò%' THEN 30  -- Rau thơm: 30 calo/100g
    ELSE 25  -- Mặc định rau xanh: 25 calo/100g
END
WHERE (category LIKE '%Rau%' OR sub_category LIKE '%Rau lá%' OR sub_category LIKE '%Rau xanh%')
  AND calories_per_100g IS NULL;
GO

-- CỦ QUẢ
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%khoai tây%' OR name LIKE '%khoai lang%' THEN 77  -- Khoai tây/lang: 77 calo/100g
    WHEN name LIKE '%cà rốt%' OR name LIKE '%ca rot%' THEN 41  -- Cà rốt: 41 calo/100g
    WHEN name LIKE '%củ cải%' OR name LIKE '%cu cai%' THEN 16  -- Củ cải: 16 calo/100g
    WHEN name LIKE '%hành tây%' OR name LIKE '%hanh tay%' THEN 40  -- Hành tây: 40 calo/100g
    WHEN name LIKE '%tỏi%' OR name LIKE '%toi%' THEN 149  -- Tỏi: 149 calo/100g
    WHEN name LIKE '%gừng%' OR name LIKE '%gung%' THEN 80  -- Gừng: 80 calo/100g
    WHEN name LIKE '%ớt%' OR name LIKE '%ot%' THEN 40  -- Ớt: 40 calo/100g
    ELSE 50  -- Mặc định củ quả: 50 calo/100g
END
WHERE (category LIKE '%Rau%' OR sub_category LIKE '%Củ%' OR sub_category LIKE '%Cu%' OR sub_category LIKE '%Củ, quả%')
  AND calories_per_100g IS NULL;
GO

-- TRÁI CÂY
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%táo%' OR name LIKE '%tao%' THEN 52  -- Táo: 52 calo/100g
    WHEN name LIKE '%chuối%' OR name LIKE '%chuoi%' THEN 89  -- Chuối: 89 calo/100g
    WHEN name LIKE '%cam%' THEN 47  -- Cam: 47 calo/100g
    WHEN name LIKE '%chanh%' THEN 29  -- Chanh: 29 calo/100g
    WHEN name LIKE '%dưa hấu%' OR name LIKE '%dua hau%' THEN 30  -- Dưa hấu: 30 calo/100g
    WHEN name LIKE '%dứa%' OR name LIKE '%dua%' THEN 50  -- Dứa: 50 calo/100g
    WHEN name LIKE '%xoài%' OR name LIKE '%xoai%' THEN 60  -- Xoài: 60 calo/100g
    WHEN name LIKE '%nho%' THEN 69  -- Nho: 69 calo/100g
    ELSE 50  -- Mặc định trái cây: 50 calo/100g
END
WHERE (category LIKE '%Trái cây%' OR category LIKE '%Trai cay%' OR sub_category LIKE '%Trái cây%' OR sub_category LIKE '%Trai cay%')
  AND calories_per_100g IS NULL;
GO

-- TRỨNG
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%trứng gà%' OR name LIKE '%trung ga%' THEN 155  -- Trứng gà: 155 calo/100g (khoảng 15.5 calo/quả)
    WHEN name LIKE '%trứng vịt%' OR name LIKE '%trung vit%' THEN 185  -- Trứng vịt: 185 calo/100g
    WHEN name LIKE '%trứng cút%' OR name LIKE '%trung cut%' THEN 158  -- Trứng cút: 158 calo/100g
    ELSE 155  -- Mặc định trứng: 155 calo/100g
END
WHERE (name LIKE '%trứng%' OR name LIKE '%trung%' OR category LIKE '%Trứng%' OR sub_category LIKE '%Trứng%')
  AND calories_per_100g IS NULL;
GO

-- GIA VỊ
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%dầu%' OR name LIKE '%dau%' THEN 884  -- Dầu ăn: 884 calo/100g
    WHEN name LIKE '%bơ%' OR name LIKE '%bo%' THEN 717  -- Bơ: 717 calo/100g
    WHEN name LIKE '%đường%' OR name LIKE '%duong%' THEN 387  -- Đường: 387 calo/100g
    WHEN name LIKE '%muối%' OR name LIKE '%muoi%' THEN 0  -- Muối: 0 calo/100g
    WHEN name LIKE '%nước mắm%' OR name LIKE '%nuoc mam%' THEN 35  -- Nước mắm: 35 calo/100g
    WHEN name LIKE '%tương%' OR name LIKE '%tuong%' THEN 60  -- Tương: 60 calo/100g
    WHEN name LIKE '%giấm%' OR name LIKE '%giam%' THEN 18  -- Giấm: 18 calo/100g
    ELSE 100  -- Mặc định gia vị: 100 calo/100g
END
WHERE (category LIKE '%Gia vị%' OR category LIKE '%Gia vi%' OR sub_category LIKE '%Gia vị%')
  AND calories_per_100g IS NULL;
GO

-- GẠO, BỘT, ĐỒ KHÔ
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%gạo%' OR name LIKE '%gao%' THEN 365  -- Gạo: 365 calo/100g
    WHEN name LIKE '%bột mì%' OR name LIKE '%bot mi%' THEN 364  -- Bột mì: 364 calo/100g
    WHEN name LIKE '%bột gạo%' OR name LIKE '%bot gao%' THEN 365  -- Bột gạo: 365 calo/100g
    WHEN name LIKE '%mì%' OR name LIKE '%mi%' THEN 371  -- Mì: 371 calo/100g
    WHEN name LIKE '%bún%' OR name LIKE '%bun%' THEN 110  -- Bún: 110 calo/100g
    WHEN name LIKE '%phở%' OR name LIKE '%pho%' THEN 110  -- Phở: 110 calo/100g
    ELSE 300  -- Mặc định gạo/bột: 300 calo/100g
END
WHERE (category LIKE '%Gạo%' OR category LIKE '%Gao%' OR category LIKE '%Bột%' OR category LIKE '%Bot%' 
       OR sub_category LIKE '%Gạo%' OR sub_category LIKE '%Bột%')
  AND calories_per_100g IS NULL;
GO

-- THỨC UỐNG
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN name LIKE '%sữa%' OR name LIKE '%sua%' THEN 61  -- Sữa: 61 calo/100g (khoảng 61 calo/100ml)
    WHEN name LIKE '%nước ngọt%' OR name LIKE '%nuoc ngot%' OR name LIKE '%cola%' THEN 42  -- Nước ngọt: 42 calo/100ml
    WHEN name LIKE '%nước ép%' OR name LIKE '%nuoc ep%' THEN 45  -- Nước ép: 45 calo/100ml
    WHEN name LIKE '%cà phê%' OR name LIKE '%ca phe%' THEN 2  -- Cà phê đen: 2 calo/100ml
    WHEN name LIKE '%trà%' OR name LIKE '%tra%' THEN 2  -- Trà: 2 calo/100ml
    ELSE 30  -- Mặc định thức uống: 30 calo/100ml
END
WHERE (category LIKE '%Đồ uống%' OR category LIKE '%Do uong%' OR category LIKE '%Thức uống%' OR category LIKE '%Thuc uong%'
       OR sub_category LIKE '%Đồ uống%' OR sub_category LIKE '%Thức uống%')
  AND calories_per_100g IS NULL;
GO

-- Cập nhật các sản phẩm còn lại với giá trị mặc định dựa trên category
UPDATE Products 
SET calories_per_100g = CASE 
    WHEN category LIKE '%Thịt%' OR category LIKE '%Thit%' THEN 200  -- Thịt mặc định: 200 calo/100g
    WHEN category LIKE '%Cá%' OR category LIKE '%Ca%' OR category LIKE '%Hải sản%' THEN 100  -- Cá/hải sản mặc định: 100 calo/100g
    WHEN category LIKE '%Rau%' THEN 25  -- Rau mặc định: 25 calo/100g
    WHEN category LIKE '%Trái cây%' OR category LIKE '%Trai cay%' THEN 50  -- Trái cây mặc định: 50 calo/100g
    WHEN category LIKE '%Gia vị%' OR category LIKE '%Gia vi%' THEN 100  -- Gia vị mặc định: 100 calo/100g
    WHEN category LIKE '%Gạo%' OR category LIKE '%Gao%' OR category LIKE '%Bột%' THEN 300  -- Gạo/bột mặc định: 300 calo/100g
    WHEN category LIKE '%Đồ uống%' OR category LIKE '%Do uong%' THEN 30  -- Đồ uống mặc định: 30 calo/100ml
    ELSE 100  -- Mặc định chung: 100 calo/100g
END
WHERE calories_per_100g IS NULL;
GO

PRINT 'Calories update completed successfully!';
PRINT 'Total products updated: ' + CAST(@@ROWCOUNT AS VARCHAR);
GO

