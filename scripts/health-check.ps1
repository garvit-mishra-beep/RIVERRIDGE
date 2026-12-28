# RIVERRIDGE - Health Check Wrapper (delegates to unified status & readiness probes)
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

$envMap = Import-RiverridgeEnv
$apiPort = if ($envMap.ContainsKey('API_PORT')) { [int]$envMap['API_PORT'] } else { 5000 }
$sfPort = if ($envMap.ContainsKey('STOREFRONT_PORT')) { [int]$envMap['STOREFRONT_PORT'] } else { 3000 }
$wkPort = if ($envMap.ContainsKey('WORKER_PORT')) { [int]$envMap['WORKER_PORT'] } else { 3001 }

& powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'status.ps1')

$allHealthy = $true
foreach ($probe in @(
  "http://127.0.0.1:${apiPort}/api/v1/public/health",
  "http://127.0.0.1:${apiPort}/api/v1/public/ready",
  "http://127.0.0.1:${sfPort}/",
  "http://127.0.0.1:${wkPort}/"
)) {
  try {
    $res = Invoke-WebRequest -Uri $probe -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
    if ($res.StatusCode -ne 200) { $allHealthy = $false }
  } catch {
    $allHealthy = $false
  }
}

if (-not $allHealthy) {
  exit 1
}
exit 0
