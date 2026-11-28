param(
  [Parameter(Mandatory=$true)]
  [ValidateSet("shell", "mfe-editor", "mfe-viewer")]
  [string]$Piece,

  [Parameter(Mandatory=$true)]
  [string]$Bucket,

  [Parameter(Mandatory=$false)]
  [string]$Profile = "default",

  [Parameter(Mandatory=$false)]
  [string]$DistributionId = ""
)

$ErrorActionPreference = "Stop"

Write-Host "==> 1. Compilando $Piece..." -ForegroundColor Cyan
Push-Location $Piece
npm run build
Pop-Location

$DistPath = Join-Path $Piece "dist"

Write-Host "==> 2. Subiendo assets con hash (Cache-Control inmutable 1 año)..." -ForegroundColor Cyan
if (Test-Path (Join-Path $DistPath "assets")) {
  aws s3 sync "$DistPath/assets" "s3://$Bucket/assets" `
    --delete `
    --cache-control "public, max-age=31536000, immutable" `
    --profile $Profile
}

Write-Host "==> 3. Subiendo puntos de entrada y configuración (TTL corto)..." -ForegroundColor Cyan
aws s3 sync "$DistPath" "s3://$Bucket" `
  --exclude "assets/*" `
  --cache-control "no-cache, max-age=0, must-revalidate" `
  --profile $Profile

# Garantiza MIME type text/javascript en el módulo de entrada de cada MFE
if ($Piece -eq "mfe-editor") {
  aws s3 cp "$DistPath/todo-editor.js" "s3://$Bucket/todo-editor.js" `
    --content-type "text/javascript; charset=utf-8" `
    --cache-control "no-cache, max-age=0, must-revalidate" `
    --profile $Profile
}
if ($Piece -eq "mfe-viewer") {
  aws s3 cp "$DistPath/todo-viewer.js" "s3://$Bucket/todo-viewer.js" `
    --content-type "text/javascript; charset=utf-8" `
    --cache-control "no-cache, max-age=0, must-revalidate" `
    --profile $Profile
}

if ($DistributionId -ne "") {
  Write-Host "==> 4. Invalidando archivos sin hash en CloudFront ($DistributionId)..." -ForegroundColor Cyan
  aws cloudfront create-invalidation `
    --distribution-id $DistributionId `
    --paths "/index.html" "/config.json" "/registry.json" "/todo-editor.js" "/todo-viewer.js" `
    --profile $Profile
}

Write-Host "==> Despliegue de $Piece completado con éxito." -ForegroundColor Green
