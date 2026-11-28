param(
  [string]$Region = "us-east-1",
  [string]$BackendStack = "todo-mfe-backend",
  [string]$FrontendStack = "todo-mfe-cloudfront",
  [string]$NameSuffix = "diego"
)

$ErrorActionPreference = "Stop"

Write-Host "==> 1. Desplegando Backend Serverless (API Gateway + Lambda + DynamoDB + SNS + SQS)..." -ForegroundColor Cyan
Push-Location backend
sam build
sam deploy `
  --stack-name $BackendStack `
  --region $Region `
  --resolve-s3 `
  --capabilities CAPABILITY_IAM `
  --no-confirm-changeset `
  --no-fail-on-empty-changeset
Pop-Location

Write-Host "==> 2. Desplegando Infraestructura Frontend (3 Buckets S3 Privados + 3 CloudFront OAC)..." -ForegroundColor Cyan
aws cloudformation deploy `
  --template-file aws/mfe-hosting-stack.yaml `
  --stack-name $FrontendStack `
  --region $Region `
  --parameter-overrides NameSuffix=$NameSuffix `
  --no-fail-on-empty-changeset

Write-Host "==> 3. Consultando Outputs reales de AWS..." -ForegroundColor Cyan
$ApiUrl = aws cloudformation describe-stacks --stack-name $BackendStack --region $Region --query "Stacks[0].Outputs[?OutputKey=='ApiTodosBaseUrl'].OutputValue" --output text

$OutputsJson = aws cloudformation describe-stacks --stack-name $FrontendStack --region $Region --query "Stacks[0].Outputs" | ConvertFrom-Json
$OutMap = @{}
foreach ($o in $OutputsJson) { $OutMap[$o.OutputKey] = $o.OutputValue }

$ShellBucket = $OutMap["ShellBucketName"]
$ShellDistId = $OutMap["ShellDistributionId"]
$ShellUrl    = $OutMap["ShellUrl"]

$EditorBucket = $OutMap["EditorBucketName"]
$EditorDistId = $OutMap["EditorDistributionId"]
$EditorModUrl = $OutMap["EditorModuleUrl"]

$ViewerBucket = $OutMap["ViewerBucketName"]
$ViewerDistId = $OutMap["ViewerDistributionId"]
$ViewerModUrl = $OutMap["ViewerModuleUrl"]

Write-Host "==> 4. Escribiendo config.json y registry.json con dominios HTTPS de CloudFront y API Gateway..." -ForegroundColor Cyan
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$ConfigJson = (@{ apiUrl = $ApiUrl } | ConvertTo-Json -Depth 4)
[System.IO.File]::WriteAllText((Resolve-Path "shell/public").Path + "\config.json", $ConfigJson, $Utf8NoBom)

$RegistryJson = (@{
  mfes = @(
    @{
      name = "todo-editor"
      tag  = "todo-editor"
      slot = "slot-editor"
      url  = $EditorModUrl
    },
    @{
      name = "todo-viewer"
      tag  = "todo-viewer"
      slot = "slot-viewer"
      url  = $ViewerModUrl
    }
  )
} | ConvertTo-Json -Depth 6)
[System.IO.File]::WriteAllText((Resolve-Path "shell/public").Path + "\registry.json", $RegistryJson, $Utf8NoBom)

Write-Host "==> 5. Compilando y subiendo las 3 piezas independientes a sus respectivos Buckets S3..." -ForegroundColor Cyan
& .\aws\deploy-piece.ps1 -Piece mfe-editor -Bucket $EditorBucket -DistributionId $EditorDistId
& .\aws\deploy-piece.ps1 -Piece mfe-viewer -Bucket $ViewerBucket -DistributionId $ViewerDistId
& .\aws\deploy-piece.ps1 -Piece shell      -Bucket $ShellBucket  -DistributionId $ShellDistId

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host " DESPLIEGUE COMPLETO EN TU CUENTA AWS" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host " Shell (Lit 3):       $ShellUrl"
Write-Host " MFE Editor (React):  $EditorModUrl"
Write-Host " MFE Viewer (Vue 3):  $ViewerModUrl"
Write-Host " API REST (/todos):   $ApiUrl"
