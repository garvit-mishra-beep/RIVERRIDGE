# RIVERRIDGE - Safe Guarded Demonstration Dataset Reset (DEC-021)
param(
  [string]$ConfirmToken,
  [string]$TargetDatabase,
  [switch]$PauseOnExit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot

function Exit-Reset {
  param([int]$Code = 0)
  if ($PauseOnExit) { Read-Host 'Press Enter to close' }
  exit $Code
}

$envMap = Import-RiverridgeEnv
if (-not $envMap.ContainsKey('DATABASE_URL')) {
  Write-Host '  [ERROR] DATABASE_URL missing in .env.' -ForegroundColor Red
  Exit-Reset 1
}

$parsed = Parse-PostgreSqlUrl -Url $envMap['DATABASE_URL']
$effectiveDb = if ([string]::IsNullOrWhiteSpace($TargetDatabase)) { $parsed.Database } else { $TargetDatabase }
if ($effectiveDb -notmatch '_(dev|test)$') {
  Write-Host "  [ABORT] Refusing reset on non-demo database '$effectiveDb'. Only *_dev or *_test databases are allowed." -ForegroundColor Red
  Exit-Reset 1
}

Write-Host ''
Write-Host '=========================================================================' -ForegroundColor Yellow
Write-Host '  RIVERRIDGE - GUARDED DEMONSTRATION DATABASE RESET' -ForegroundColor White
Write-Host "  Target Database: $($parsed.Host):$($parsed.Port)/$effectiveDb" -ForegroundColor Yellow
Write-Host '  This will revert domain records back to the canonical seeded state.' -ForegroundColor Gray
Write-Host '  An automatic pre-reset safety backup will be created first.' -ForegroundColor Gray
Write-Host '=========================================================================' -ForegroundColor Yellow
Write-Host ''

if ($ConfirmToken -ne 'YES_RESET_DEMO') {
  $typed = Read-Host 'Type YES_RESET_DEMO to proceed (anything else aborts safely)'
  if ($typed -ne 'YES_RESET_DEMO') {
    Write-Host '  [CANCELLED] Reset aborted safely. No database changes made.' -ForegroundColor Green
    Exit-Reset 0
  }
}

# Stop tracked launcher processes cleanly so no active session holds locks
$reg = Read-ProcessRegistry
if ($reg) {
  Write-Host '  [1/3] Stopping active RIVERRIDGE launcher services before reset...' -ForegroundColor Cyan
  & powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'stop.ps1')
  if ($LASTEXITCODE -ne 0) {
    Write-Host '  [ERROR] Failed to stop active launcher processes cleanly.' -ForegroundColor Red
    Exit-Reset 1
  }
}

# Create automatic safety snapshot BEFORE resetting
Write-Host '  [2/3] Creating automatic pre-reset backup...' -ForegroundColor Cyan
& powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'backup.ps1') -DatabaseName $effectiveDb -Label 'pre-reset'
if ($LASTEXITCODE -ne 0) {
  Write-Host '  [ERROR] Pre-reset backup failed. Aborting reset safely.' -ForegroundColor Red
  Exit-Reset 1
}

# Run guarded reset-demo TypeScript engine
Write-Host '  [3/3] Resetting & auditing demonstration dataset...' -ForegroundColor Cyan
$prevDbUrl = $env:DATABASE_URL
Push-Location $root
try {
  $env:DATABASE_URL = "postgresql://$($parsed.User):$($parsed.Password)@$($parsed.Host):$($parsed.Port)/$effectiveDb$($parsed.Query)"
  & pnpm --filter @riverridge/api exec tsx src/scripts/reset-demo.ts --confirm
  if ($LASTEXITCODE -ne 0) {
    Write-LauncherLog -Component 'RESET' -Level 'ERROR' -Message "Demo reset failed on $effectiveDb."
    Exit-Reset 1
  }
  & pnpm --filter @riverridge/api exec tsx src/scripts/sync-role-permissions.ts
  Write-LauncherLog -Component 'RESET' -Level 'SUCCESS' -Message "Demo reset verified cleanly on $effectiveDb."
} finally {
  $env:DATABASE_URL = $prevDbUrl
  Pop-Location
}

Write-Host ''
Write-Host '  [SUCCESS] Demonstration database restored to verified initial state.' -ForegroundColor Green
Write-Host '  Pre-reset backup preserved in backups\.' -ForegroundColor DarkGray
Write-Host ''
Exit-Reset 0
