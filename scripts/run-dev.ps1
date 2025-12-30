# PowerShell script to run dev server with auto-clean
# Usage: .\run-dev.ps1

Write-Host "Cleaning .next cache..." -ForegroundColor Yellow
if (Test-Path .next) {
    Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
    Write-Host "Cache cleaned!" -ForegroundColor Green
}

Write-Host "Starting GroceryAI development server..." -ForegroundColor Green
npm.cmd run dev

