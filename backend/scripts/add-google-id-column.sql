-- Add google_id column to Users table for Google OAuth
USE GroceryAI;
GO

-- Check if column already exists
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Users') AND name = 'google_id')
BEGIN
    ALTER TABLE Users ADD google_id NVARCHAR(255) NULL;
    PRINT 'Added google_id column to Users table';
END
ELSE
BEGIN
    PRINT 'google_id column already exists';
END
GO

-- Create index on google_id for faster lookups
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Users_google_id' AND object_id = OBJECT_ID('Users'))
BEGIN
    CREATE INDEX IX_Users_google_id ON Users(google_id) WHERE google_id IS NOT NULL;
    PRINT 'Created index on google_id';
END
ELSE
BEGIN
    PRINT 'Index on google_id already exists';
END
GO

PRINT 'Migration completed successfully!';
GO

