# Script to check database connection
# Usage: .\check-db.ps1

Write-Host "Checking database connection..." -ForegroundColor Cyan
Write-Host ""

# Check if .env file exists
if (-not (Test-Path ".env")) {
    Write-Host "ERROR: .env file not found!" -ForegroundColor Red
    Write-Host "Please create .env file from env.example" -ForegroundColor Yellow
    exit 1
}

Write-Host "✓ .env file exists" -ForegroundColor Green

# Check if server is running
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3000/api/products" -Method GET -ErrorAction Stop
    Write-Host "✓ Next.js server is running" -ForegroundColor Green
} catch {
    Write-Host "✗ Next.js server is NOT running" -ForegroundColor Red
    Write-Host "  Please run: npm.cmd run dev" -ForegroundColor Yellow
    exit 1
}

# Try to connect to database via API
Write-Host ""
Write-Host "Testing database connection via API..." -ForegroundColor Cyan
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3000/api/products" -Method GET -ErrorAction Stop
    $data = $response.Content | ConvertFrom-Json
    
    if ($data.products) {
        Write-Host "✓ Database connection successful!" -ForegroundColor Green
        Write-Host "  Found $($data.products.Count) products" -ForegroundColor Green
    } else {
        Write-Host "⚠ API returned but no products found" -ForegroundColor Yellow
        Write-Host "  You may need to seed the database" -ForegroundColor Yellow
    }
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    Write-Host "✗ Database connection failed (HTTP $statusCode)" -ForegroundColor Red
    
    if ($statusCode -eq 500) {
        Write-Host ""
        Write-Host "Possible issues:" -ForegroundColor Yellow
        Write-Host "  1. Database 'GroceryAI' does not exist" -ForegroundColor Yellow
        Write-Host "     → Run scripts/init-db.sql in SQL Server Management Studio" -ForegroundColor White
        Write-Host "  2. SQL Server is not running" -ForegroundColor Yellow
        Write-Host "     → Start SQL Server service" -ForegroundColor White
        Write-Host "  3. Connection string in .env is incorrect" -ForegroundColor Yellow
        Write-Host "     → Check SQL_SERVER and SQL_DATABASE in .env file" -ForegroundColor White
    }
}

Write-Host ""
Write-Host "To seed database, run:" -ForegroundColor Cyan
Write-Host "  .\seed-api.ps1" -ForegroundColor White
Write-Host "or" -ForegroundColor Cyan
Write-Host "  Invoke-WebRequest -Uri http://localhost:3000/api/admin/seed -Method POST" -ForegroundColor White

