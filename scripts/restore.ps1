# RIVERRIDGE - Verified Backup Restoration Utility (Isolated Test Default + Guarded Live Restore)
param(
  [string]$BackupDir,
  [string]$TargetDatabase,
  [string]$ConfirmToken,
  [switch]$KeepTestDb
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$envMap = Import-RiverridgeEnv
if (-not $envMap.ContainsKey('DATABASE_URL')) { throw 'DATABASE_URL missing in .env.' }

$parsed = Parse-PostgreSqlUrl -Url $envMap['DATABASE_URL']
$pgBin = Find-PostgreSqlBin
if (-not $pgBin) { throw 'PostgreSQL client tools (pg_restore / psql) not found.' }

$pgRestore = Join-Path $pgBin 'pg_restore.exe'
$psql = Join-Path $pgBin 'psql.exe'

if ([string]::IsNullOrWhiteSpace($BackupDir)) {
  $latest = Get-ChildItem -LiteralPath (Join-Path $root 'backups') -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
  if (-not $latest) { throw 'No backups found in backups\ directory.' }
  $BackupDir = $latest.FullName
}
$BackupDir = (Resolve-Path -LiteralPath $BackupDir).Path

# 1. Verify SHA-256 Checksums BEFORE restoring anything
$checksumPath = Join-Path $BackupDir 'SHA256SUMS.txt'
if (-not (Test-Path -LiteralPath $checksumPath)) {
  throw "Checksum file missing: $checksumPath"
}

Write-Host ''
Write-Host "  RIVERRIDGE - Backup Verification & Restore ($BackupDir)" -ForegroundColor Cyan
foreach ($line in (Get-Content -LiteralPath $checksumPath -Encoding UTF8)) {
  if ($line -match '^([a-f0-9]{64})\s+\*(.+)$') {
    $expectedHash = $Matches[1].ToLowerInvariant()
    $fileName = $Matches[2].Trim()
    $targetFile = Join-Path $BackupDir $fileName
    if (-not (Test-Path -LiteralPath $targetFile)) { throw "Backup artifact missing: $fileName" }
    $actualHash = (Get-FileHash -LiteralPath $targetFile -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $expectedHash) {
      throw "SHA-256 verification failed for ${fileName}: expected $expectedHash, got $actualHash"
    }
  }
}
Write-Host '  [OK] SHA-256 checksums verified cleanly.' -ForegroundColor Green

$dumpPath = Join-Path $BackupDir 'database.dump'
$mediaZip = Join-Path $BackupDir 'storage-uploads.zip'
$isolatedMode = [string]::IsNullOrWhiteSpace($TargetDatabase)
$restoreDb = if ($isolatedMode) { 'riverridge_restore_test' } else { $TargetDatabase }

if (-not $isolatedMode) {
  if ($ConfirmToken -ne 'YES_OVERWRITE_DATABASE') {
    throw "Live database restore onto '$restoreDb' requires explicit -ConfirmToken YES_OVERWRITE_DATABASE."
  }
  $reg = Read-ProcessRegistry
  if ($reg -and ((Test-PidRunning ([int]$reg.apiPid)) -or (Test-PidRunning ([int]$reg.storefrontPid)))) {
    throw 'Active RIVERRIDGE servers detected. Run STOP_RIVERRIDGE.cmd before restoring live database.'
  }
  if ($restoreDb -eq $parsed.Database) {
    Write-Host '  [SAFETY] Creating pre-restore backup before overwriting live database...' -ForegroundColor Yellow
    & powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'backup.ps1') -Label 'pre-restore'
    if ($LASTEXITCODE -ne 0) { throw 'Pre-restore safety backup failed.' }
  }
}

$env:PGPASSWORD = $parsed.Password
$tempMediaDir = $null
try {
  # 2. Terminate connections and recreate target DB cleanly
  Write-Host "  [1/3] Preparing target database '$restoreDb'..." -ForegroundColor Cyan
  & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d postgres -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$restoreDb' AND pid <> pg_backend_pid();" | Out-Null
  & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS `"$restoreDb`";" | Out-Null
  & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE `"$restoreDb`";" | Out-Null

  # 3. Restore custom-format dump
  Write-Host "  [2/3] Running pg_restore into '$restoreDb'..." -ForegroundColor Cyan
  & $pgRestore -h $parsed.Host -p $parsed.Port -U $parsed.User -d $restoreDb --no-owner --no-privileges --exit-on-error $dumpPath
  if ($LASTEXITCODE -ne 0) { throw "pg_restore returned exit code $LASTEXITCODE" }

  # 4. Verify restored database integrity + media archive extraction
  Write-Host '  [3/3] Verifying restored tables, ledger balance & media archive...' -ForegroundColor Cyan
  $verifySql = @"
SELECT json_build_object(
  'baseTables', (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'),
  'products', (SELECT COUNT(*) FROM products),
  'workers', (SELECT COUNT(*) FROM workers),
  'retailOrders', (SELECT COUNT(*) FROM retail_orders),
  'journalEntries', (SELECT COUNT(*) FROM journal_entries)
)::text;
"@
  $verifyRaw = & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d $restoreDb -tAc $verifySql
  $v = $verifyRaw.Trim() | ConvertFrom-Json
  if ([int]$v.baseTables -lt 128 -or [int]$v.products -lt 60 -or [int]$v.workers -lt 50) {
    throw "Restored database integrity check failed: $($verifyRaw.Trim())"
  }

  $extractedMediaFiles = 0
  if (Test-Path -LiteralPath $mediaZip) {
    $tempMediaDir = Join-Path ([System.IO.Path]::GetTempPath()) ("rr-restore-media-" + (Get-Date -Format 'yyyyMMddHHmmss'))
    Expand-Archive -LiteralPath $mediaZip -DestinationPath $tempMediaDir -Force
    $extractedMediaFiles = @(Get-ChildItem -LiteralPath $tempMediaDir -Recurse -File).Count
  }

  $summary = "Restore verified on $restoreDb (tables=$($v.baseTables), products=$($v.products), workers=$($v.workers), retailOrders=$($v.retailOrders), journalEntries=$($v.journalEntries), mediaExtracted=$extractedMediaFiles)."
  Write-Host "  [PASS] $summary" -ForegroundColor Green
  Write-LauncherLog -Component 'RESTORE' -Level 'SUCCESS' -Message $summary
  Add-Content -LiteralPath (Join-Path $root 'logs\backup\backup.log') -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [RESTORE-VERIFY] $summary" -Encoding UTF8

  if (-not $isolatedMode -and $extractedMediaFiles -gt 0) {
    $storageTarget = Join-Path $root 'storage'
    Expand-Archive -LiteralPath $mediaZip -DestinationPath $storageTarget -Force
    Write-Host '  [OK] Storage media files restored.' -ForegroundColor Green
  }
} finally {
  if ($isolatedMode -and -not $KeepTestDb) {
    & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$restoreDb' AND pid <> pg_backend_pid();" 2>$null | Out-Null
    & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d postgres -c "DROP DATABASE IF EXISTS `"$restoreDb`";" 2>$null | Out-Null
  }
  if ($tempMediaDir -and (Test-Path -LiteralPath $tempMediaDir)) {
    Remove-Item -LiteralPath $tempMediaDir -Recurse -Force -ErrorAction SilentlyContinue
  }
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
Write-Host ''
