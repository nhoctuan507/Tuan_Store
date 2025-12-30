# Script kiểm tra database cho Google OAuth
Write-Host "=== KIỂM TRA DATABASE CHO GOOGLE OAUTH ===" -ForegroundColor Cyan
Write-Host ""

# Kiểm tra file .env
$envFile = ".env"
if (Test-Path $envFile) {
    $content = Get-Content $envFile
    $hasClientId = $content | Select-String -Pattern "^GOOGLE_CLIENT_ID="
    $hasClientSecret = $content | Select-String -Pattern "^GOOGLE_CLIENT_SECRET="
    
    Write-Host "Kiểm tra .env:" -ForegroundColor Yellow
    if ($hasClientId) {
        Write-Host "  [OK] GOOGLE_CLIENT_ID: Da co" -ForegroundColor Green
    } else {
        Write-Host "  [ERROR] GOOGLE_CLIENT_ID: CHUA CO" -ForegroundColor Red
    }
    
    if ($hasClientSecret) {
        Write-Host "  [OK] GOOGLE_CLIENT_SECRET: Da co" -ForegroundColor Green
    } else {
        Write-Host "  [ERROR] GOOGLE_CLIENT_SECRET: CHUA CO" -ForegroundColor Red
        Write-Host "  -> Can them GOOGLE_CLIENT_SECRET vao file .env" -ForegroundColor Yellow
    }
} else {
    Write-Host "  [ERROR] File .env khong ton tai!" -ForegroundColor Red
}

Write-Host ""
Write-Host "=== HUONG DAN ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Kiem tra terminal/console khi chay 'npm run dev'" -ForegroundColor Yellow
Write-Host "   -> Xem log chi tiet ve loi trong callback route" -ForegroundColor White
Write-Host ""
Write-Host "2. Kiem tra database co cot google_id chua:" -ForegroundColor Yellow
Write-Host "   -> Chay script: backend/scripts/add-google-id-column.sql trong SSMS" -ForegroundColor White
Write-Host ""
Write-Host "3. Neu thieu GOOGLE_CLIENT_SECRET:" -ForegroundColor Yellow
Write-Host "   -> Vao Google Cloud Console" -ForegroundColor White
Write-Host "   -> Copy Client Secret vao file .env" -ForegroundColor White
Write-Host "   -> Restart server" -ForegroundColor White
Write-Host ""

