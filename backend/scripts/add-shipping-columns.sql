-- Add shipping columns to Orders table
USE GroceryAI;
GO

-- Add shippingName column
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'shippingName')
BEGIN
    ALTER TABLE Orders ADD shippingName NVARCHAR(255) NULL;
    PRINT 'Added shippingName column to Orders';
END
ELSE
BEGIN
    PRINT 'shippingName column already exists';
END
GO

-- Add shippingPhone column
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'shippingPhone')
BEGIN
    ALTER TABLE Orders ADD shippingPhone NVARCHAR(50) NULL;
    PRINT 'Added shippingPhone column to Orders';
END
ELSE
BEGIN
    PRINT 'shippingPhone column already exists';
END
GO

-- Add shippingAddress column
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Orders') AND name = 'shippingAddress')
BEGIN
    ALTER TABLE Orders ADD shippingAddress NVARCHAR(MAX) NULL;
    PRINT 'Added shippingAddress column to Orders';
END
ELSE
BEGIN
    PRINT 'shippingAddress column already exists';
END
GO

PRINT 'Shipping columns migration completed!';
GO


