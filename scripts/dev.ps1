# RIVERRIDGE - Development Mode Launcher (API ready-wait + Storefront & Worker hot-reload)
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$envMap = Import-RiverridgeEnv
$apiPort = if ($envMap.ContainsKey('API_PORT')) { [int]$envMap['API_PORT'] } else { 5000 }
$sfPort = if ($envMap.ContainsKey('STOREFRONT_PORT')) { [int]$envMap['STOREFRONT_PORT'] } else { 3000 }
$wkPort = if ($envMap.ContainsKey('WORKER_PORT')) { [int]$envMap['WORKER_PORT'] } else { 3001 }

Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host '  RIVERRIDGE - Starting Development Servers (Hot Reload)' -ForegroundColor White
Write-Host '=========================================================================' -ForegroundColor DarkCyan

$apiProc = Start-Process -FilePath 'cmd.exe' `
  -ArgumentList @('/c', 'pnpm dev:api') `
  -WorkingDirectory $root `
  -PassThru

if (-not (Wait-HttpEndpoint -Url "http://127.0.0.1:${apiPort}/api/v1/public/ready" -TimeoutSeconds 45)) {
  & taskkill /PID $apiProc.Id /T /F 2>$null | Out-Null
  throw "Express dev API failed readiness on port $apiPort."
}

$sfProc = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', 'pnpm dev:storefront') -WorkingDirectory $root -PassThru
$wkProc = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', 'pnpm dev:worker') -WorkingDirectory $root -PassThru

$lan = Get-ActiveLanIPv4
Write-Host "  Storefront Local: http://localhost:${sfPort}" -ForegroundColor Green
if ($lan.PrimaryIp) {
  Write-Host "  Storefront LAN:   http://$($lan.PrimaryIp):${sfPort}" -ForegroundColor Cyan
}
Write-Host "  Worker Portal:    http://127.0.0.1:${wkPort}" -ForegroundColor White
Write-Host '  Press Ctrl+C in this window or close child terminals to stop dev servers.' -ForegroundColor DarkGray

Wait-Process -Id $apiProc.Id, $sfProc.Id, $wkProc.Id
