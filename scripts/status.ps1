# RIVERRIDGE - Comprehensive System Status, Isolation & Health Inspector
param(
  [switch]$PauseOnExit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$envMap = Import-RiverridgeEnv

$apiPort = if ($envMap.ContainsKey('API_PORT')) { [int]$envMap['API_PORT'] } else { 5000 }
$sfPort = if ($envMap.ContainsKey('STOREFRONT_PORT')) { [int]$envMap['STOREFRONT_PORT'] } else { 3000 }
$wkPort = if ($envMap.ContainsKey('WORKER_PORT')) { [int]$envMap['WORKER_PORT'] } else { 3001 }
$dbPort = 5433
$maskedDb = 'Not configured'
if ($envMap.ContainsKey('DATABASE_URL')) {
  try {
    $parsedDb = Parse-PostgreSqlUrl -Url $envMap['DATABASE_URL']
    $dbPort = $parsedDb.Port
    $maskedDb = $parsedDb.MaskedUrl
  } catch {}
}

$reg = Read-ProcessRegistry
if ($reg) {
  if ($reg.apiPort) { $apiPort = [int]$reg.apiPort }
  if ($reg.storefrontPort) { $sfPort = [int]$reg.storefrontPort }
  if ($reg.workerPort) { $wkPort = [int]$reg.workerPort }
}

Write-Host ''
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host '  RIVERRIDGE - Live System Status & Security Binding Report' -ForegroundColor White
Write-Host '=========================================================================' -ForegroundColor DarkCyan

# 1. PostgreSQL Check
$pgPids = @(Get-ListeningPidsOnPort -Port $dbPort)
Write-Host "  PostgreSQL ($maskedDb):" -ForegroundColor White -NoNewline
if ($pgPids.Count -gt 0) {
  Write-Host " RUNNING (PID $($pgPids -join ','))" -ForegroundColor Green
} else {
  Write-Host ' DOWN' -ForegroundColor Red
}

function Probe-Service {
  param([string]$Name, [int]$Port, [string]$ProbeUrl, [string]$ExpectedHostScope)
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  $addrs = if ($conns) { @($conns | Select-Object -ExpandProperty LocalAddress -Unique) -join ', ' } else { 'None' }
  $httpOk = $false
  $detail = ''
  try {
    $r = Invoke-WebRequest -Uri $ProbeUrl -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
    $httpOk = ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400)
    $detail = "HTTP $($r.StatusCode)"
  } catch {
    $detail = 'Unreachable'
  }
  $statusColor = if ($httpOk) { 'Green' } else { 'Yellow' }
  $statusText = if ($httpOk) { 'HEALTHY' } else { 'STOPPED' }
  Write-Host ("  {0,-28} {1,-9} Port={2,-5} Bind=[{3}] ({4}) | Expected: {5}" -f $Name, $statusText, $Port, $addrs, $detail, $ExpectedHostScope) -ForegroundColor $statusColor
}

Probe-Service -Name 'Express API' -Port $apiPort -ProbeUrl "http://127.0.0.1:${apiPort}/api/v1/public/health" -ExpectedHostScope 'Loopback (127.0.0.1)'
Probe-Service -Name 'Customer Storefront' -Port $sfPort -ProbeUrl "http://127.0.0.1:${sfPort}/" -ExpectedHostScope 'LAN + Loopback (0.0.0.0)'
Probe-Service -Name 'Worker Portal' -Port $wkPort -ProbeUrl "http://127.0.0.1:${wkPort}/" -ExpectedHostScope 'Loopback (127.0.0.1)'

# 2. LAN & QR Summary
$lanInfo = Get-ActiveLanIPv4
Write-Host ''
if ($lanInfo.PrimaryIp) {
  Write-Host "  Wi-Fi / LAN URL:    http://$($lanInfo.PrimaryIp):${sfPort} [$($lanInfo.AdapterName)]" -ForegroundColor Cyan
} else {
  Write-Host '  Wi-Fi / LAN URL:    Offline (no active private LAN IPv4 adapter)' -ForegroundColor Yellow
}
Write-Host "  Local Storefront:   http://localhost:${sfPort}" -ForegroundColor White
Write-Host "  Worker Portal:      http://127.0.0.1:${wkPort}" -ForegroundColor White

# 3. Build & Latest Backup Status
$staleness = Get-BuildStalenessInfo
Write-Host "  Production Build:   $($staleness.Reason)" -ForegroundColor $(if ($staleness.NeedsBuild) { 'Yellow' } else { 'Green' })

$backupRoot = Join-Path $root 'backups'
$latestBackup = Get-ChildItem -LiteralPath $backupRoot -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
if ($latestBackup) {
  Write-Host "  Latest Backup:      $($latestBackup.Name)" -ForegroundColor White
} else {
  Write-Host '  Latest Backup:      None created yet' -ForegroundColor DarkGray
}

if ($reg) {
  Write-Host "  Tracked PIDs:       API=$($reg.apiPid), Storefront=$($reg.storefrontPid), Worker=$($reg.workerPid) (started $($reg.startedAt))" -ForegroundColor DarkGray
}
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host ''

if ($PauseOnExit) {
  Read-Host 'Press Enter to close'
}
