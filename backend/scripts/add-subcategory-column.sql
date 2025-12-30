-- Add sub_category column to Products table
USE GroceryAI;
GO

-- Add sub_category column if it doesn't exist
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Products') AND name = 'sub_category')
BEGIN
    ALTER TABLE Products ADD sub_category NVARCHAR(100) NULL;
    PRINT 'Added sub_category column to Products table';
END
ELSE
BEGIN
    PRINT 'Sub_category column already exists';
END
GO

-- Create index for better performance when filtering by sub_category
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Products_SubCategory')
BEGIN
    CREATE INDEX IX_Products_SubCategory ON Products(sub_category);
    PRINT 'Created index on sub_category column';
END
ELSE
BEGIN
    PRINT 'Index on sub_category already exists';
END
GO

PRINT 'Migration completed successfully!';
GO

