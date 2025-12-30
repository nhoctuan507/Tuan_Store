# PowerShell script to seed database via API
# Usage: .\seed-api.ps1

$uri = "http://localhost:3000/api/admin/seed"

Write-Host "Seeding database..." -ForegroundColor Green
Write-Host "Calling: POST $uri" -ForegroundColor Gray

try {
    $response = Invoke-WebRequest -Uri $uri -Method POST -UseBasicParsing
    
    Write-Host "`n✅ Success!" -ForegroundColor Green
    Write-Host $response.Content -ForegroundColor White
} catch {
    Write-Host "`n❌ Error:" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "Response:" -ForegroundColor Yellow
        Write-Host $responseBody -ForegroundColor White
    }
}
