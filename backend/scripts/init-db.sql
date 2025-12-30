-- Create database if not exists
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'GroceryAI')
BEGIN
    CREATE DATABASE GroceryAI;
END
GO

USE GroceryAI;
GO

-- Create Products table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Products')
BEGIN
    CREATE TABLE Products (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(255) NOT NULL,
        image NVARCHAR(500),
        price DECIMAL(10,2) NOT NULL,
        tags NVARCHAR(500), -- Comma-separated tags
        description NVARCHAR(MAX),
        stock INT DEFAULT 100,
        createdAt DATETIME DEFAULT GETDATE(),
        updatedAt DATETIME DEFAULT GETDATE()
    );
END
GO

-- Create Cart table (session-based, temporary)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Cart')
BEGIN
    CREATE TABLE Cart (
        id INT IDENTITY(1,1) PRIMARY KEY,
        sessionId NVARCHAR(255) NOT NULL,
        productId INT NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        createdAt DATETIME DEFAULT GETDATE(),
        FOREIGN KEY (productId) REFERENCES Products(id) ON DELETE CASCADE
    );
END
GO

-- Create index for better performance
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Cart_SessionId')
BEGIN
    CREATE INDEX IX_Cart_SessionId ON Cart(sessionId);
END
GO

