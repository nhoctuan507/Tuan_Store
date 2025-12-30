-- Add category column to Products table
USE GroceryAI;
GO

-- Add category column if it doesn't exist
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'category')
BEGIN
    ALTER TABLE Products ADD category NVARCHAR(100) NULL;
    PRINT 'Added category column to Products table';
END
ELSE
BEGIN
    PRINT 'Category column already exists';
END
GO

-- Create index for better performance when filtering by category
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Products_Category')
BEGIN
    CREATE INDEX IX_Products_Category ON Products(category);
    PRINT 'Created index on category column';
END
ELSE
BEGIN
    PRINT 'Index on category already exists';
END
GO

PRINT 'Migration completed successfully!';
GO



