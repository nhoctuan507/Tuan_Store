# Script chạy dev server với clean cache
# Sử dụng script này thay vì npm run dev để tránh lỗi hot reload

Write-Host "Cleaning .next directory..." -ForegroundColor Yellow
if (Test-Path .next) {
    Remove-Item -Recurse -Force .next
    Write-Host "Cleaned .next directory" -ForegroundColor Green
} else {
    Write-Host ".next directory not found, skipping..." -ForegroundColor Gray
}

Write-Host "Starting Next.js dev server..." -ForegroundColor Yellow
npm run dev

