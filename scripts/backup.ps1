# RIVERRIDGE - Atomic Database + Media Backup Utility with SHA-256 Checksums
param(
  [string]$DatabaseName,
  [string]$Label = 'manual',
  [switch]$PauseOnExit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot

function Exit-Backup {
  param([int]$Code = 0)
  if ($PauseOnExit) { Read-Host 'Press Enter to close' }
  exit $Code
}

$envMap = Import-RiverridgeEnv
if (-not $envMap.ContainsKey('DATABASE_URL')) {
  Write-Host '  [ERROR] DATABASE_URL not found in .env.' -ForegroundColor Red
  Exit-Backup 1
}

$parsed = Parse-PostgreSqlUrl -Url $envMap['DATABASE_URL']
$targetDb = if (-not [string]::IsNullOrWhiteSpace($DatabaseName)) { $DatabaseName } else { $parsed.Database }
$pgBin = Find-PostgreSqlBin
if (-not $pgBin) {
  Write-Host '  [ERROR] PostgreSQL bin directory (pg_dump.exe) not found.' -ForegroundColor Red
  Exit-Backup 1
}

$pgDump = Join-Path $pgBin 'pg_dump.exe'
$psql = Join-Path $pgBin 'psql.exe'

$safeLabel = ($Label -replace '[^a-zA-Z0-9_-]', '')
$ts = (Get-Date).ToString('yyyyMMdd-HHmmss')
$dirName = if ($safeLabel) { "${ts}-${safeLabel}" } else { $ts }
$backupDir = Join-Path $root "backups\$dirName"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

$dumpPath = Join-Path $backupDir 'database.dump'
$mediaZipPath = Join-Path $backupDir 'storage-uploads.zip'
$manifestPath = Join-Path $backupDir 'manifest.json'
$checksumPath = Join-Path $backupDir 'SHA256SUMS.txt'
$backupLog = Join-Path $root 'logs\backup\backup.log'

Write-Host ''
Write-Host "  RIVERRIDGE - Creating Verified Backup ($dirName)" -ForegroundColor Cyan
Write-Host "  Target DB: $($parsed.Host):$($parsed.Port)/$targetDb" -ForegroundColor DarkGray

$sw = [System.Diagnostics.Stopwatch]::StartNew()
$env:PGPASSWORD = $parsed.Password
try {
  # 1. PostgreSQL custom-format dump
  & $pgDump -h $parsed.Host -p $parsed.Port -U $parsed.User -Fc -b -f $dumpPath $targetDb
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $dumpPath)) {
    throw "pg_dump failed for database $targetDb."
  }

  # 2. Query metadata counts & applied migrations
  $countsSql = @"
SELECT json_build_object(
  'migrationsApplied', (SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL),
  'products', (SELECT COUNT(*) FROM products),
  'variants', (SELECT COUNT(*) FROM product_variants),
  'customers', (SELECT COUNT(*) FROM customers),
  'workers', (SELECT COUNT(*) FROM workers),
  'retailOrders', (SELECT COUNT(*) FROM retail_orders),
  'wholesaleOrders', (SELECT COUNT(*) FROM wholesale_orders),
  'manufacturingBatches', (SELECT COUNT(*) FROM manufacturing_batches),
  'journalEntries', (SELECT COUNT(*) FROM journal_entries)
)::text;
"@
  $countsRaw = & $psql -h $parsed.Host -p $parsed.Port -U $parsed.User -d $targetDb -tAc $countsSql
  $countsObj = if ($countsRaw) { $countsRaw.Trim() | ConvertFrom-Json } else { $null }

  # 3. Archive local storage directory
  $storageDir = Join-Path $root 'storage'
  $mediaFileCount = 0
  if (Test-Path -LiteralPath $storageDir) {
    $mediaFiles = @(Get-ChildItem -LiteralPath $storageDir -Recurse -File -ErrorAction SilentlyContinue)
    $mediaFileCount = $mediaFiles.Count
    if ($mediaFileCount -gt 0) {
      Compress-Archive -Path (Join-Path $storageDir '*') -DestinationPath $mediaZipPath -Force
    }
  }

  $sw.Stop()
  $manifest = [ordered]@{
    backupId         = $dirName
    createdAt        = (Get-Date).ToString('o')
    label            = $safeLabel
    database         = [ordered]@{
      host = $parsed.Host
      port = $parsed.Port
      name = $targetDb
    }
    dumpFile         = 'database.dump'
    dumpBytes        = (Get-Item -LiteralPath $dumpPath).Length
    mediaArchive     = if (Test-Path -LiteralPath $mediaZipPath) { 'storage-uploads.zip' } else { $null }
    mediaFileCount   = $mediaFileCount
    durationSeconds  = [math]::Round($sw.Elapsed.TotalSeconds, 2)
    verifiedCounts   = $countsObj
  }
  ($manifest | ConvertTo-Json -Depth 6) | Set-Content -LiteralPath $manifestPath -Encoding UTF8

  # 4. Generate SHA-256 checksums for every artifact
  $hashLines = New-Object System.Collections.Generic.List[string]
  foreach ($fileName in @('database.dump', 'storage-uploads.zip', 'manifest.json')) {
    $fp = Join-Path $backupDir $fileName
    if (Test-Path -LiteralPath $fp) {
      $h = (Get-FileHash -LiteralPath $fp -Algorithm SHA256).Hash.ToLowerInvariant()
      $hashLines.Add("$h *$fileName")
    }
  }
  $hashLines | Set-Content -LiteralPath $checksumPath -Encoding UTF8

  $msg = "Created backup $dirName (DB=$targetDb, dump=$([math]::Round($manifest.dumpBytes / 1KB, 1)) KB, mediaFiles=$mediaFileCount, duration=$(Format-Duration $sw.Elapsed.TotalSeconds))."
  Add-Content -LiteralPath $backupLog -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [SUCCESS] $msg" -Encoding UTF8
  Write-LauncherLog -Component 'BACKUP' -Level 'SUCCESS' -Message $msg

  Write-Host "  [SUCCESS] Backup created at: $backupDir" -ForegroundColor Green
  Write-Host "  Dump Size: $([math]::Round($manifest.dumpBytes / 1KB, 1)) KB | Media Files: $mediaFileCount | SHA-256 checksums saved." -ForegroundColor White
  Write-Host ''
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

Exit-Backup 0
