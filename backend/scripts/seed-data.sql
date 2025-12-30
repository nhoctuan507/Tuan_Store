USE GroceryAI;
GO

-- Clear existing data
DELETE FROM Cart;
DELETE FROM Products;
GO

-- Reset identity
DBCC CHECKIDENT ('Products', RESEED, 0);
DBCC CHECKIDENT ('Cart', RESEED, 0);
GO

-- Insert sample products
INSERT INTO Products (name, image, price, tags, description, stock) VALUES
(N'Cà chua', 'https://images.unsplash.com/photo-1546090849-824d5df0f6a6?w=400', 25000, N'Rau củ,Salad,Nấu ăn', N'Cà chua tươi ngon, giàu vitamin C', 50),
(N'Thịt heo ba chỉ', 'https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=400', 120000, N'Thịt,Protein,Nấu ăn', N'Thịt heo ba chỉ tươi, thích hợp nướng hoặc kho', 30),
(N'Cá hồi', 'https://images.unsplash.com/photo-1544943910-4c1dc44aab44?w=400', 250000, N'Cá,Protein,Nấu ăn', N'Cá hồi tươi, giàu omega-3', 20),
(N'Rau cải xanh', 'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?w=400', 15000, N'Rau củ,Nấu ăn', N'Rau cải xanh tươi, giàu chất xơ', 40),
(N'Ớt chuông', 'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=400', 35000, N'Rau củ,Salad,Nấu ăn', N'Ớt chuông đỏ, vàng, xanh tươi ngon', 35),
(N'Hành tây', 'https://images.unsplash.com/photo-1618512496249-a0c6f8263f7e?w=400', 20000, N'Rau củ,Gia vị,Nấu ăn', N'Hành tây vàng, thơm ngon', 60),
(N'Tỏi', 'https://images.unsplash.com/photo-1605872217866-3a01fbfb2c3a?w=400', 30000, N'Gia vị,Nấu ăn', N'Tỏi tươi, thơm nồng', 80),
(N'Gừng', 'https://images.unsplash.com/photo-1606914501446-6e0e1a6c0c8e?w=400', 40000, N'Gia vị,Nấu ăn', N'Gừng tươi, cay nồng', 50),
(N'Cà rốt', 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400', 25000, N'Rau củ,Salad,Nấu ăn', N'Cà rốt tươi, giàu beta-carotene', 45),
(N'Khoai tây', 'https://images.unsplash.com/photo-1518977822534-7049a61ee0c2?w=400', 30000, N'Rau củ,Nấu ăn', N'Khoai tây tươi, thích hợp chiên hoặc nấu', 55),
(N'Thịt bò', 'https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=400', 280000, N'Thịt,Protein,Nấu ăn', N'Thịt bò tươi, thơm ngon', 25),
(N'Gà nguyên con', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400', 150000, N'Thịt,Protein,Nấu ăn', N'Gà tươi, thích hợp nướng hoặc luộc', 15),
(N'Tôm tươi', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400', 180000, N'Hải sản,Protein,Nấu ăn', N'Tôm tươi, ngọt thịt', 20),
(N'Mực tươi', 'https://images.unsplash.com/photo-1606914501446-6e0e1a6c0c8e?w=400', 200000, N'Hải sản,Protein,Nấu ăn', N'Mực tươi, dai giòn', 18),
(N'Rau muống', 'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?w=400', 12000, N'Rau củ,Nấu ăn', N'Rau muống tươi, xanh mướt', 50),
(N'Bắp cải', 'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?w=400', 18000, N'Rau củ,Salad,Nấu ăn', N'Bắp cải tươi, giòn ngon', 40),
(N'Đậu phụ', 'https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=400', 15000, N'Đậu,Protein,Chay', N'Đậu phụ tươi, mềm mịn', 60),
(N'Trứng gà', 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=400', 35000, N'Trứng,Protein,Nấu ăn', N'Trứng gà tươi, giàu protein', 100),
(N'Nấm hương', 'https://images.unsplash.com/photo-1618512496249-a0c6f8263f7e?w=400', 45000, N'Nấm,Chay,Nấu ăn', N'Nấm hương khô, thơm đậm đà', 30),
(N'Bí đỏ', 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400', 22000, N'Rau củ,Nấu ăn', N'Bí đỏ tươi, ngọt bùi', 35);
GO

PRINT 'Seed data inserted successfully!';
GO

