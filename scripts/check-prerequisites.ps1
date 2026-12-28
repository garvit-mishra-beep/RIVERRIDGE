# RIVERRIDGE - Local Environment Prerequisite Check
param(
  [switch]$Quiet
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$logFile = Join-Path $root 'logs\setup\prerequisites.log'
$failures = @()

function Report-Check {
  param([string]$Label, [bool]$Ok, [string]$Detail)
  $tag = if ($Ok) { 'PASS' } else { 'FAIL' }
  $line = "[$tag] $Label : $Detail"
  Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8
  if (-not $Quiet) {
    $color = if ($Ok) { 'Green' } else { 'Red' }
    Write-Host "  [$tag] " -ForegroundColor $color -NoNewline
    Write-Host "$Label ($Detail)"
  }
}

"=== RIVERRIDGE Prerequisite Check $((Get-Date).ToString('o')) ===" | Set-Content -LiteralPath $logFile -Encoding UTF8
if (-not $Quiet) {
  Write-Host ''
  Write-Host '  RIVERRIDGE - Environment Prerequisite Check' -ForegroundColor White
  Write-Host '  -------------------------------------------' -ForegroundColor DarkGray
}

# 1. Node.js >= 26.1.0
$nodeVer = (& node -v 2>$null)
$nodeOk = $false
if ($nodeVer -match '^v(\d+)\.(\d+)\.') {
  $nodeOk = ([int]$Matches[1] -gt 26) -or ([int]$Matches[1] -eq 26 -and [int]$Matches[2] -ge 1)
}
Report-Check -Label 'Node.js runtime (>=26.1.0)' -Ok $nodeOk -Detail $(if ($nodeVer) { $nodeVer } else { 'Not found' })
if (-not $nodeOk) { $failures += 'Node.js >= 26.1.0 is required.' }

# 2. pnpm >= 12.23.0
$pnpmVer = (& pnpm -v 2>$null)
$pnpmOk = $false
if ($pnpmVer -match '^(\d+)\.(\d+)\.') {
  $pnpmOk = ([int]$Matches[1] -gt 12) -or ([int]$Matches[1] -eq 12 -and [int]$Matches[2] -ge 23)
}
Report-Check -Label 'pnpm package manager (>=12.23.0)' -Ok $pnpmOk -Detail $(if ($pnpmVer) { "v$pnpmVer" } else { 'Not found' })
if (-not $pnpmOk) { $failures += 'pnpm >= 12.23.0 is required.' }

# 3. Git
$gitVer = (& git --version 2>$null)
$gitOk = -not [string]::IsNullOrWhiteSpace($gitVer)
Report-Check -Label 'Git CLI' -Ok $gitOk -Detail $(if ($gitOk) { $gitVer } else { 'Not found' })

# 4. PostgreSQL binaries & TCP port
$pgBin = Find-PostgreSqlBin
$pgBinOk = ($null -ne $pgBin)
Report-Check -Label 'PostgreSQL CLI tools (pg_dump / pg_restore / psql)' -Ok $pgBinOk -Detail $(if ($pgBinOk) { $pgBin } else { 'Not found in PATH or C:\Program Files\PostgreSQL\*' })
if (-not $pgBinOk) { $failures += 'PostgreSQL 16-19 client binaries are required.' }

$envMap = Import-RiverridgeEnv
$dbPort = 5433
if ($envMap.ContainsKey('DATABASE_URL')) {
  try {
    $parsedDb = Parse-PostgreSqlUrl -Url $envMap['DATABASE_URL']
    $dbPort = $parsedDb.Port
  } catch {}
}
$pgListen = @(Get-ListeningPidsOnPort -Port $dbPort)
$pgPortOk = ($pgListen.Count -gt 0)
Report-Check -Label "PostgreSQL TCP listener (127.0.0.1:$dbPort)" -Ok $pgPortOk -Detail $(if ($pgPortOk) { "Listening (PID $($pgListen -join ', '))" } else { "Nothing listening on port $dbPort" })
if (-not $pgPortOk) { $failures += "PostgreSQL is not listening on port $dbPort." }

# 5. PowerShell Execution Policy
$execPolicy = Get-ExecutionPolicy -Scope CurrentUser
$policyOk = $execPolicy -in @('RemoteSigned', 'Unrestricted', 'AllSigned', 'Undefined', 'Bypass')
Report-Check -Label 'PowerShell CurrentUser ExecutionPolicy' -Ok $policyOk -Detail "$execPolicy (effective: $(Get-ExecutionPolicy))"

# 6. Disk Space >= 2 GB
$driveLetter = $root.Substring(0, 1)
$driveInfo = Get-PSDrive -Name $driveLetter -ErrorAction SilentlyContinue
$freeGb = if ($driveInfo) { [math]::Round($driveInfo.Free / 1GB, 2) } else { 0 }
$diskOk = ($freeGb -ge 2.0)
Report-Check -Label "Free Disk Space (${driveLetter}:)" -Ok $diskOk -Detail "${freeGb} GB free"
if (-not $diskOk) { $failures += 'At least 2 GB of free disk space is recommended.' }

if ($failures.Count -gt 0) {
  Write-LauncherLog -Component 'PREREQ' -Level 'ERROR' -Message ($failures -join ' | ')
  exit 1
}

Write-LauncherLog -Component 'PREREQ' -Level 'SUCCESS' -Message 'All local Windows prerequisites passed.'
exit 0
