# RIVERRIDGE - Controlled Native Windows Environment Setup (Idempotent & Non-Destructive)
param(
  [switch]$SkipInstall,
  [switch]$SkipBuild,
  [switch]$UpgradeDevSecrets,
  [switch]$ForceReseed,
  [string]$DbPassword
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$ts = (Get-Date).ToString('yyyyMMdd-HHmmss')
$logFile = Join-Path $root "logs\setup\setup-${ts}.log"

Write-Host ''
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host '  RIVERRIDGE - Controlled Local Windows Environment Setup' -ForegroundColor White
Write-Host '=========================================================================' -ForegroundColor DarkCyan

Push-Location $root
try {
  # 1. Environment file check (NEVER overwrite an existing .env blindly)
  $envPath = Join-Path $root '.env'
  if (-not (Test-Path -LiteralPath $envPath)) {
    Write-Host '  [1/7] Bootstrapping .env from .env.example...' -ForegroundColor Cyan
    Copy-Item -LiteralPath (Join-Path $root '.env.example') -Destination $envPath
    if (-not [string]::IsNullOrWhiteSpace($DbPassword)) {
      $rawEnv = Get-Content -LiteralPath $envPath -Raw -Encoding UTF8
      $rawEnv = $rawEnv.Replace('<DB_PASSWORD>', $DbPassword)
      $rawEnv | Set-Content -LiteralPath $envPath -Encoding UTF8
    }
    & powershell.exe -NoProfile -File (Join-Path $root 'scripts\generate-local-secrets.ps1') -SyncApps 2>&1 | Tee-Object -FilePath $logFile -Append
  } else {
    Write-Host '  [1/7] Existing .env preserved (checking secret placeholders)...' -ForegroundColor Cyan
    if ($UpgradeDevSecrets) {
      & powershell.exe -NoProfile -File (Join-Path $root 'scripts\generate-local-secrets.ps1') -Force -SyncApps 2>&1 | Tee-Object -FilePath $logFile -Append
    } else {
      & powershell.exe -NoProfile -File (Join-Path $root 'scripts\generate-local-secrets.ps1') -SyncApps 2>&1 | Tee-Object -FilePath $logFile -Append
    }
  }

  $envMap = Import-RiverridgeEnv
  $dbUrl = $envMap['DATABASE_URL']
  if (-not $dbUrl -or $dbUrl.Contains('<DB_PASSWORD>')) {
    throw 'DATABASE_URL in .env still contains <DB_PASSWORD>. Set your local PostgreSQL password in .env and re-run setup.ps1.'
  }

  # 2. Prerequisite verification
  Write-Host '  [2/7] Verifying Windows host prerequisites...' -ForegroundColor Cyan
  & powershell.exe -NoProfile -File (Join-Path $root 'scripts\check-prerequisites.ps1') 2>&1 | Tee-Object -FilePath $logFile -Append
  if ($LASTEXITCODE -ne 0) { throw 'Host prerequisite verification failed.' }

  # 3. Install dependencies cleanly with frozen lockfile
  if (-not $SkipInstall) {
    Write-Host '  [3/7] Installing dependencies (pnpm install --frozen-lockfile)...' -ForegroundColor Cyan
    & pnpm install --frozen-lockfile 2>&1 | Tee-Object -FilePath $logFile -Append
    if ($LASTEXITCODE -ne 0) { throw 'pnpm install --frozen-lockfile failed.' }
  } else {
    Write-Host '  [3/7] Skipping dependency install (-SkipInstall).' -ForegroundColor DarkGray
  }

  # 4. Generate Prisma client
  Write-Host '  [4/7] Generating Prisma client...' -ForegroundColor Cyan
  & pnpm --filter @riverridge/api exec prisma generate 2>&1 | Tee-Object -FilePath $logFile -Append
  if ($LASTEXITCODE -ne 0) { throw 'Prisma client generation failed.' }

  # 5. Apply migrations safely
  Write-Host '  [5/7] Deploying database schema migrations...' -ForegroundColor Cyan
  & pnpm --filter @riverridge/api exec prisma migrate deploy 2>&1 | Tee-Object -FilePath $logFile -Append
  if ($LASTEXITCODE -ne 0) { throw 'Prisma migrate deploy failed.' }

  # 6. Check dataset state (NEVER wipe populated database unless -ForceReseed is passed)
  Write-Host '  [6/7] Inspecting dataset & syncing demonstration RBAC grants...' -ForegroundColor Cyan
  $pgBin = Find-PostgreSqlBin
  $parsedDb = Parse-PostgreSqlUrl -Url $dbUrl
  $env:PGPASSWORD = $parsedDb.Password
  try {
    $psql = Join-Path $pgBin 'psql.exe'
    $productCountRaw = & $psql -h $parsedDb.Host -p $parsedDb.Port -U $parsedDb.User -d $parsedDb.Database -tAc "SELECT COUNT(*) FROM products;" 2>$null
    $productCount = 0
    if ($productCountRaw) { [int]::TryParse($productCountRaw.Trim(), [ref]$productCount) | Out-Null }
  } finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  }

  if ($productCount -eq 0 -or $ForceReseed) {
    Write-Host "  [SEED] Populating demonstration dataset (existing products=$productCount)..." -ForegroundColor Yellow
    & pnpm db:seed 2>&1 | Tee-Object -FilePath $logFile -Append
    if ($LASTEXITCODE -ne 0) { throw 'Database seed failed.' }
  } else {
    Write-Host "  [SEED] Database already populated ($productCount products); skipping destructive seed." -ForegroundColor Green
  }

  & pnpm --filter @riverridge/api exec tsx src/scripts/sync-role-permissions.ts 2>&1 | Tee-Object -FilePath $logFile -Append

  # 7. Compile production builds
  if (-not $SkipBuild) {
    Write-Host '  [7/7] Building production artifacts...' -ForegroundColor Cyan
    & powershell.exe -NoProfile -File (Join-Path $root 'scripts\build.ps1') 2>&1 | Tee-Object -FilePath $logFile -Append
    if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }
  } else {
    Write-Host '  [7/7] Skipping production build (-SkipBuild).' -ForegroundColor DarkGray
  }

  Write-LauncherLog -Component 'SETUP' -Level 'SUCCESS' -Message 'Controlled setup completed cleanly.'
  Write-Host ''
  Write-Host '  [SETUP COMPLETE] RIVERRIDGE is ready. Run START_RIVERRIDGE.cmd to launch.' -ForegroundColor Green
  Write-Host "  Setup log: $logFile" -ForegroundColor DarkGray
  Write-Host ''
} finally {
  Pop-Location
}
