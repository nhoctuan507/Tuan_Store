# Script kiểm tra cấu hình Google OAuth
Write-Host "=== KIỂM TRA CẤU HÌNH GOOGLE OAUTH ===" -ForegroundColor Cyan
Write-Host ""

$envFile = ".env"
if (Test-Path $envFile) {
    Write-Host "Đang đọc file .env..." -ForegroundColor Yellow
    $content = Get-Content $envFile
    
    $googleClientId = $content | Select-String -Pattern "^GOOGLE_CLIENT_ID="
    $googleClientSecret = $content | Select-String -Pattern "^GOOGLE_CLIENT_SECRET="
    $googleRedirectUri = $content | Select-String -Pattern "^GOOGLE_REDIRECT_URI="
    $baseUrl = $content | Select-String -Pattern "^NEXT_PUBLIC_BASE_URL="
    
    Write-Host "`nCác biến môi trường hiện tại:" -ForegroundColor Green
    if ($googleClientId) {
        Write-Host "✓ GOOGLE_CLIENT_ID: $($googleClientId.Line)" -ForegroundColor Green
    } else {
        Write-Host "✗ GOOGLE_CLIENT_ID: CHƯA CÓ" -ForegroundColor Red
    }
    
    if ($googleClientSecret) {
        Write-Host "✓ GOOGLE_CLIENT_SECRET: Đã có" -ForegroundColor Green
    } else {
        Write-Host "✗ GOOGLE_CLIENT_SECRET: CHƯA CÓ" -ForegroundColor Red
    }
    
    if ($googleRedirectUri) {
        Write-Host "✓ GOOGLE_REDIRECT_URI: $($googleRedirectUri.Line)" -ForegroundColor Green
    } else {
        Write-Host "✗ GOOGLE_REDIRECT_URI: CHƯA CÓ (sẽ dùng mặc định)" -ForegroundColor Yellow
    }
    
    if ($baseUrl) {
        Write-Host "✓ NEXT_PUBLIC_BASE_URL: $($baseUrl.Line)" -ForegroundColor Green
    } else {
        Write-Host "✗ NEXT_PUBLIC_BASE_URL: CHƯA CÓ (sẽ dùng http://localhost:3000)" -ForegroundColor Yellow
    }
    
    Write-Host "`n=== HƯỚNG DẪN SỬA LỖI redirect_uri_mismatch ===" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "1. Kiểm tra trong Google Cloud Console:" -ForegroundColor Yellow
    Write-Host "   - Vào: https://console.cloud.google.com/apis/credentials" -ForegroundColor White
    Write-Host "   - Chọn OAuth 2.0 Client ID của bạn" -ForegroundColor White
    Write-Host "   - Kiểm tra phần 'Authorized redirect URIs'" -ForegroundColor White
    Write-Host ""
    
    $redirectUri = if ($googleRedirectUri) {
        ($googleRedirectUri.Line -split "=")[1].Trim()
    } else {
        $base = if ($baseUrl) { ($baseUrl.Line -split "=")[1].Trim() } else { "http://localhost:3000" }
        "$base/api/auth/google/callback"
    }
    
    Write-Host "2. Redirect URI trong code của bạn là:" -ForegroundColor Yellow
    Write-Host "   $redirectUri" -ForegroundColor White -BackgroundColor DarkGray
    Write-Host ""
    Write-Host "3. Đảm bảo URI này ĐÚNG Y NHƯ trong Google Cloud Console (không có trailing slash, đúng protocol, đúng port)" -ForegroundColor Yellow
    Write-Host ""
    
} else {
    Write-Host "✗ File .env không tồn tại!" -ForegroundColor Red
    Write-Host "Tạo file .env từ env.example..." -ForegroundColor Yellow
}

