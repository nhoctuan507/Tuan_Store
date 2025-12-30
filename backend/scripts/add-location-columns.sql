-- Add location columns (latitude, longitude) to Orders table
USE GroceryAI;
GO

-- Add latitude column
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'latitude')
BEGIN
    ALTER TABLE Orders ADD latitude FLOAT NULL;
    PRINT 'Added latitude column to Orders';
END
ELSE
BEGIN
    PRINT 'latitude column already exists';
END
GO

-- Add longitude column
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'longitude')
BEGIN
    ALTER TABLE Orders ADD longitude FLOAT NULL;
    PRINT 'Added longitude column to Orders';
END
ELSE
BEGIN
    PRINT 'longitude column already exists';
END
GO

-- Add detailed address columns (optional, for better address structure)
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'province')
BEGIN
    ALTER TABLE Orders ADD province NVARCHAR(255) NULL;
    PRINT 'Added province column to Orders';
END
ELSE
BEGIN
    PRINT 'province column already exists';
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'district')
BEGIN
    ALTER TABLE Orders ADD district NVARCHAR(255) NULL;
    PRINT 'Added district column to Orders';
END
ELSE
BEGIN
    PRINT 'district column already exists';
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'ward')
BEGIN
    ALTER TABLE Orders ADD ward NVARCHAR(255) NULL;
    PRINT 'Added ward column to Orders';
END
ELSE
BEGIN
    PRINT 'ward column already exists';
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'streetAddress')
BEGIN
    ALTER TABLE Orders ADD streetAddress NVARCHAR(500) NULL;
    PRINT 'Added streetAddress column to Orders';
END
ELSE
BEGIN
    PRINT 'streetAddress column already exists';
END
GO

PRINT 'Location columns migration completed!';
GO

