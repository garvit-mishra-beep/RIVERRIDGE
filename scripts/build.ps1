# RIVERRIDGE - Production Artifact Builder (API + Storefront + Worker Portal)
param(
  [switch]$PauseOnFinish
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$ts = (Get-Date).ToString('yyyyMMdd-HHmmss')
$logFile = Join-Path $root "logs\launcher\build-${ts}.log"

Write-Host ''
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host '  RIVERRIDGE - Compiling Production Artifacts (API + Storefront + Worker)' -ForegroundColor White
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host ''

$sw = [System.Diagnostics.Stopwatch]::StartNew()
Import-RiverridgeEnv | Out-Null
$prevNodeEnv = $env:NODE_ENV
$env:NODE_ENV = 'production'

Push-Location $root
try {
  Write-Host '  [1/3] Compiling Express API (@riverridge/api)...' -ForegroundColor Cyan
  & pnpm --filter @riverridge/api build 2>&1 | Tee-Object -FilePath $logFile -Append
  if ($LASTEXITCODE -ne 0) { throw 'API production build failed.' }

  Write-Host '  [2/3] Compiling Customer Storefront (@riverridge/storefront)...' -ForegroundColor Cyan
  & pnpm --filter @riverridge/storefront build 2>&1 | Tee-Object -FilePath $logFile -Append
  if ($LASTEXITCODE -ne 0) { throw 'Storefront production build failed.' }

  Write-Host '  [3/3] Compiling Worker Portal (@riverridge/worker-portal)...' -ForegroundColor Cyan
  & pnpm --filter @riverridge/worker-portal build 2>&1 | Tee-Object -FilePath $logFile -Append
  if ($LASTEXITCODE -ne 0) { throw 'Worker Portal production build failed.' }

  $expected = @(
    'apps\api\dist\apps\api\src\index.js',
    'apps\storefront\.next\BUILD_ID',
    'apps\worker-portal\.next\BUILD_ID'
  )
  foreach ($rel in $expected) {
    $full = Join-Path $root $rel
    if (-not (Test-Path -LiteralPath $full)) {
      throw "Verification error: expected build output missing ($rel)."
    }
  }

  $sw.Stop()
  $stamp = @{
    builtAtUtc      = (Get-Date).ToUniversalTime().ToString('o')
    durationSeconds = [math]::Round($sw.Elapsed.TotalSeconds, 2)
    storefrontId    = (Get-Content -LiteralPath (Join-Path $root 'apps\storefront\.next\BUILD_ID') -Raw).Trim()
    workerId        = (Get-Content -LiteralPath (Join-Path $root 'apps\worker-portal\.next\BUILD_ID') -Raw).Trim()
  }
  ($stamp | ConvertTo-Json) | Set-Content -LiteralPath (Join-Path $root 'logs\launcher\build-stamp.json') -Encoding UTF8

  Write-LauncherLog -Component 'BUILD' -Level 'SUCCESS' -Message "All production builds completed in $(Format-Duration $sw.Elapsed.TotalSeconds)."
  Write-Host ''
  Write-Host "  [BUILD COMPLETE] API, Storefront, and Worker Portal built in $(Format-Duration $sw.Elapsed.TotalSeconds)." -ForegroundColor Green
  Write-Host "  Log file: $logFile" -ForegroundColor DarkGray
  Write-Host ''
} finally {
  if ($null -eq $prevNodeEnv) { Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue } else { $env:NODE_ENV = $prevNodeEnv }
  Pop-Location
}

if ($PauseOnFinish) {
  Read-Host 'Press Enter to close'
}
