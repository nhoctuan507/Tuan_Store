-- Add calories_per_100g column to Products table
USE GroceryAI;
GO

-- Add calories_per_100g column if it doesn't exist
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'calories_per_100g')
BEGIN
    ALTER TABLE Products ADD calories_per_100g DECIMAL(10,2) NULL;
    PRINT 'Added calories_per_100g column to Products table';
END
ELSE
BEGIN
    PRINT 'Calories_per_100g column already exists';
END
GO

-- Create index for better performance when filtering by calories
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Products_Calories')
BEGIN
    CREATE INDEX IX_Products_Calories ON Products(calories_per_100g);
    PRINT 'Created index on calories_per_100g column';
END
ELSE
BEGIN
    PRINT 'Index on calories_per_100g already exists';
END
GO

PRINT 'Migration completed successfully!';
GO

