# RIVERRIDGE - Native Windows Production & Demonstration Launcher
param(
  [switch]$OpenBrowser,
  [switch]$ForceRebuild,
  [switch]$QuietQr,
  [int]$ApiPort = 0,
  [int]$StorefrontPort = 0,
  [int]$WorkerPort = 0,
  [switch]$PauseOnExit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories
$root = Get-RiverridgeRoot
$totalSw = [System.Diagnostics.Stopwatch]::StartNew()

function Exit-Launcher {
  param([int]$Code = 0)
  if ($PauseOnExit) {
    Read-Host 'Press Enter to close'
  }
  exit $Code
}

Write-Host ''
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host '  RIVERRIDGE - Local Enterprise Storefront & Operations Launcher' -ForegroundColor White
Write-Host '=========================================================================' -ForegroundColor DarkCyan
Write-Host ''

# 1. Load & validate .env configuration
$envPath = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envPath)) {
  Write-Host '  [ERROR] .env file not found. Run setup cleanly first (.\scripts\setup.ps1).' -ForegroundColor Red
  Write-LauncherLog -Component 'START' -Level 'ERROR' -Message '.env missing on startup.'
  Exit-Launcher 1
}

$envMap = Import-RiverridgeEnv
$targetApiPort = if ($ApiPort -gt 0) { $ApiPort } elseif ($envMap.ContainsKey('API_PORT')) { [int]$envMap['API_PORT'] } else { 5000 }
$targetStorefrontPort = if ($StorefrontPort -gt 0) { $StorefrontPort } elseif ($envMap.ContainsKey('STOREFRONT_PORT')) { [int]$envMap['STOREFRONT_PORT'] } else { 3000 }
$targetWorkerPort = if ($WorkerPort -gt 0) { $WorkerPort } elseif ($envMap.ContainsKey('WORKER_PORT')) { [int]$envMap['WORKER_PORT'] } else { 3001 }

if (-not $envMap.ContainsKey('DATABASE_URL') -or $envMap['DATABASE_URL'].Contains('<DB_PASSWORD>')) {
  Write-Host '  [ERROR] DATABASE_URL in .env is missing or contains placeholder password.' -ForegroundColor Red
  Exit-Launcher 1
}
$parsedDb = Parse-PostgreSqlUrl -Url $envMap['DATABASE_URL']

# 2. Check existing RIVERRIDGE tracked instance or external port occupancy
$existing = Read-ProcessRegistry
if ($existing) {
  $apiAlive = Test-PidRunning -ProcessId ([int]$existing.apiPid)
  $sfAlive = Test-PidRunning -ProcessId ([int]$existing.storefrontPid)
  $wkAlive = Test-PidRunning -ProcessId ([int]$existing.workerPid)
  if ($apiAlive -and $sfAlive -and $wkAlive -and [int]$existing.apiPort -eq $targetApiPort -and [int]$existing.storefrontPort -eq $targetStorefrontPort -and [int]$existing.workerPort -eq $targetWorkerPort) {
    Write-Host '  [INFO] RIVERRIDGE is already running under tracked launcher PIDs.' -ForegroundColor Green
    & powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'status.ps1')
    if ($OpenBrowser) {
      Start-Process "http://localhost:${targetStorefrontPort}" | Out-Null
      Start-Process "http://127.0.0.1:${targetWorkerPort}" | Out-Null
    }
    Exit-Launcher 0
  }
  Remove-ProcessRegistry
}

$portConflicts = @()
foreach ($p in @($targetApiPort, $targetStorefrontPort, $targetWorkerPort)) {
  $owners = @(Get-ListeningPidsOnPort -Port $p)
  if ($owners.Count -gt 0) {
    $desc = ($owners | ForEach-Object {
      $proc = Get-Process -Id $_ -ErrorAction SilentlyContinue
      if ($proc) { "$($proc.ProcessName) (PID $_)" } else { "PID $_" }
    }) -join ', '
    $portConflicts += "Port $p in use by $desc"
  }
}
if ($portConflicts.Count -gt 0) {
  Write-Host '  [ERROR] Target application ports are already occupied by untracked processes:' -ForegroundColor Red
  foreach ($c in $portConflicts) { Write-Host "    - $c" -ForegroundColor Yellow }
  Write-Host '  Close the conflicting sessions or pass -ForcePorts to STOP_RIVERRIDGE / stop.ps1 before launching.' -ForegroundColor Gray
  Write-LauncherLog -Component 'START' -Level 'ERROR' -Message ("Port conflict: " + ($portConflicts -join '; '))
  Exit-Launcher 1
}

# 3. Verify PostgreSQL service & connectivity
Write-Host "  [1/5] Checking PostgreSQL on 127.0.0.1:$($parsedDb.Port)..." -ForegroundColor Cyan
$pgPids = @(Get-ListeningPidsOnPort -Port $parsedDb.Port)
if ($pgPids.Count -eq 0) {
  Write-Host "  [ERROR] PostgreSQL is not listening on port $($parsedDb.Port). Start PostgreSQL service first." -ForegroundColor Red
  Write-LauncherLog -Component 'START' -Level 'ERROR' -Message "PostgreSQL unreachable on port $($parsedDb.Port)."
  Exit-Launcher 1
}

$pgBin = Find-PostgreSqlBin
if ($pgBin) {
  $psql = Join-Path $pgBin 'psql.exe'
  $env:PGPASSWORD = $parsedDb.Password
  try {
    $pendingMig = & $psql -h $parsedDb.Host -p $parsedDb.Port -U $parsedDb.User -d $parsedDb.Database -tAc "SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL;" 2>$null
    if ($LASTEXITCODE -ne 0) {
      Write-Host "  [ERROR] Unable to authenticate or connect to database $($parsedDb.Database)." -ForegroundColor Red
      Exit-Launcher 1
    }
    if ($pendingMig -and [int]$pendingMig.Trim() -gt 0) {
      Write-Host "  [WARN] Database has unfinished migrations; run setup.ps1 to inspect." -ForegroundColor Yellow
    }
  } finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  }
}

# 4. Verify build presence & staleness
Write-Host '  [2/5] Checking compiled production builds...' -ForegroundColor Cyan
$buildSw = [System.Diagnostics.Stopwatch]::StartNew()
$staleness = Get-BuildStalenessInfo
if ($ForceRebuild -or $staleness.NeedsBuild) {
  $reason = if ($ForceRebuild) { 'Forced rebuild requested.' } else { $staleness.Reason }
  Write-Host "  [BUILD] $reason Compiling fresh artifacts..." -ForegroundColor Yellow
  & powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'build.ps1')
  if ($LASTEXITCODE -ne 0) {
    Write-LauncherLog -Component 'START' -Level 'ERROR' -Message 'Auto-build failed during startup.'
    Exit-Launcher 1
  }
} else {
  Write-Host "  [OK] $($staleness.Reason)" -ForegroundColor Green
}
$buildSw.Stop()

# 5. Launch Express API strictly on loopback 127.0.0.1
Write-Host "  [3/5] Starting RIVERRIDGE Express API (127.0.0.1:${targetApiPort})..." -ForegroundColor Cyan
$apiSw = [System.Diagnostics.Stopwatch]::StartNew()
$launchedPids = @()

function Abort-PartialStart {
  foreach ($pidToKill in $launchedPids) {
    if ($pidToKill -gt 0) {
      & taskkill /PID $pidToKill /T /F 2>$null | Out-Null
    }
  }
}

$prevNodeEnv = $env:NODE_ENV
$prevPort = $env:PORT
$prevApiPort = $env:API_PORT
$prevApiUrl = $env:API_URL
$prevCookieSecure = $env:COOKIE_SECURE
$prevStorefrontPort = $env:STOREFRONT_PORT
$prevWorkerPort = $env:WORKER_PORT

try {
  $env:NODE_ENV = 'production'
  $env:PORT = "$targetApiPort"
  $env:API_PORT = "$targetApiPort"
  $env:API_URL = "http://127.0.0.1:${targetApiPort}"
  $env:STOREFRONT_PORT = "$targetStorefrontPort"
  $env:WORKER_PORT = "$targetWorkerPort"
  if (-not $env:COOKIE_SECURE) { $env:COOKIE_SECURE = 'false' }

  $apiOut = Join-Path $root 'logs\api\api.out.log'
  $apiErr = Join-Path $root 'logs\api\api.err.log'
  $apiEntry = Join-Path $root 'apps\api\dist\apps\api\src\index.js'
  $apiProc = Start-Process -FilePath 'node' `
    -ArgumentList @("`"$apiEntry`"") `
    -WorkingDirectory (Join-Path $root 'apps\api') `
    -WindowStyle Hidden `
    -RedirectStandardOutput $apiOut `
    -RedirectStandardError $apiErr `
    -PassThru
  $launchedPids += $apiProc.Id

  if (-not (Wait-HttpEndpoint -Url "http://127.0.0.1:${targetApiPort}/api/v1/public/ready" -TimeoutSeconds 45)) {
    Abort-PartialStart
    Write-Host "  [ERROR] Express API failed readiness check. Inspect $apiErr" -ForegroundColor Red
    Write-LauncherLog -Component 'START' -Level 'ERROR' -Message "API failed readiness check on port $targetApiPort."
    Exit-Launcher 1
  }
  $apiSw.Stop()
  Write-Host "  [READY] Express API listening on 127.0.0.1:${targetApiPort} ($(Format-Duration $apiSw.Elapsed.TotalSeconds))" -ForegroundColor Green

  # 6. Launch Storefront (0.0.0.0:$targetStorefrontPort) & Worker Portal (127.0.0.1:$targetWorkerPort)
  Write-Host "  [4/5] Starting Customer Storefront (0.0.0.0:${targetStorefrontPort}) & Worker Portal (127.0.0.1:${targetWorkerPort})..." -ForegroundColor Cyan
  $webSw = [System.Diagnostics.Stopwatch]::StartNew()

  $sfNextBin = Join-Path $root 'apps\storefront\node_modules\next\dist\bin\next'
  $wkNextBin = Join-Path $root 'apps\worker-portal\node_modules\next\dist\bin\next'
  $sfOut = Join-Path $root 'logs\storefront\storefront.out.log'
  $sfErr = Join-Path $root 'logs\storefront\storefront.err.log'
  $wkOut = Join-Path $root 'logs\worker\worker.out.log'
  $wkErr = Join-Path $root 'logs\worker\worker.err.log'

  $sfProc = Start-Process -FilePath 'node' `
    -ArgumentList @("`"$sfNextBin`"", 'start', '-H', '0.0.0.0', '-p', "$targetStorefrontPort") `
    -WorkingDirectory (Join-Path $root 'apps\storefront') `
    -WindowStyle Hidden `
    -RedirectStandardOutput $sfOut `
    -RedirectStandardError $sfErr `
    -PassThru
  $launchedPids += $sfProc.Id

  $wkProc = Start-Process -FilePath 'node' `
    -ArgumentList @("`"$wkNextBin`"", 'start', '-H', '127.0.0.1', '-p', "$targetWorkerPort") `
    -WorkingDirectory (Join-Path $root 'apps\worker-portal') `
    -WindowStyle Hidden `
    -RedirectStandardOutput $wkOut `
    -RedirectStandardError $wkErr `
    -PassThru
  $launchedPids += $wkProc.Id

  if (-not (Wait-HttpEndpoint -Url "http://127.0.0.1:${targetStorefrontPort}/" -TimeoutSeconds 45)) {
    Abort-PartialStart
    Write-Host "  [ERROR] Storefront failed readiness check. Inspect $sfErr" -ForegroundColor Red
    Write-LauncherLog -Component 'START' -Level 'ERROR' -Message "Storefront failed readiness check on port $targetStorefrontPort."
    Exit-Launcher 1
  }
  if (-not (Wait-HttpEndpoint -Url "http://127.0.0.1:${targetWorkerPort}/" -TimeoutSeconds 45)) {
    Abort-PartialStart
    Write-Host "  [ERROR] Worker Portal failed readiness check. Inspect $wkErr" -ForegroundColor Red
    Write-LauncherLog -Component 'START' -Level 'ERROR' -Message "Worker Portal failed readiness check on port $targetWorkerPort."
    Exit-Launcher 1
  }
  $webSw.Stop()
  Write-Host "  [READY] Storefront & Worker Portal compiled servers active ($(Format-Duration $webSw.Elapsed.TotalSeconds))" -ForegroundColor Green

  # 7. LAN Discovery, Local QR Generation & Firewall check
  Write-Host '  [5/5] Discovering LAN IPv4 address & generating local QR code...' -ForegroundColor Cyan
  $lanInfo = Get-ActiveLanIPv4
  $localStorefrontUrl = "http://localhost:${targetStorefrontPort}"
  $workerUrl = "http://127.0.0.1:${targetWorkerPort}"
  $lanStorefrontUrl = if ($lanInfo.PrimaryIp) { "http://$($lanInfo.PrimaryIp):${targetStorefrontPort}" } else { $null }

  $qrSvgPath = Join-Path $root 'logs\launcher\storefront-qr.svg'
  $qrHtmlPath = Join-Path $root 'logs\launcher\storefront-access.html'
  $qrTarget = if ($lanStorefrontUrl) { $lanStorefrontUrl } else { $localStorefrontUrl }

  $qrOutput = & node (Join-Path $root 'scripts\lib\generate-qr.mjs') $qrTarget "--svg=$qrSvgPath" "--html=$qrHtmlPath" "--local=$localStorefrontUrl" "--worker=$workerUrl" --terminal

  $firewallAllow = $false
  try {
    $fwFilters = Get-NetFirewallPortFilter -Protocol TCP -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq "$targetStorefrontPort" }
    if ($fwFilters) {
      foreach ($f in $fwFilters) {
        $rule = $f | Get-NetFirewallRule -ErrorAction SilentlyContinue
        if ($rule -and $rule.Enabled -eq 'True' -and $rule.Direction -eq 'Inbound' -and $rule.Action -eq 'Allow') {
          $firewallAllow = $true
          break
        }
      }
    }
  } catch {}

  $totalSw.Stop()
  Save-ProcessRegistry -State @{
    mode             = 'production'
    startedAt        = (Get-Date).ToString('o')
    apiPid           = $apiProc.Id
    storefrontPid    = $sfProc.Id
    workerPid        = $wkProc.Id
    apiPort          = $targetApiPort
    storefrontPort   = $targetStorefrontPort
    workerPort       = $targetWorkerPort
    lanIp            = $lanInfo.PrimaryIp
    lanAdapter       = $lanInfo.AdapterName
    lanUrl           = $lanStorefrontUrl
    startupSeconds   = [math]::Round($totalSw.Elapsed.TotalSeconds, 2)
  }

  $metrics = @{
    recordedAt       = (Get-Date).ToString('o')
    buildCheckSec    = [math]::Round($buildSw.Elapsed.TotalSeconds, 2)
    apiReadySec      = [math]::Round($apiSw.Elapsed.TotalSeconds, 2)
    frontendsReadySec = [math]::Round($webSw.Elapsed.TotalSeconds, 2)
    totalStartupSec  = [math]::Round($totalSw.Elapsed.TotalSeconds, 2)
  }
  ($metrics | ConvertTo-Json) | Set-Content -LiteralPath (Join-Path $root 'logs\launcher\startup-metrics.json') -Encoding UTF8

  Write-LauncherLog -Component 'START' -Level 'SUCCESS' -Message "RIVERRIDGE started in $(Format-Duration $totalSw.Elapsed.TotalSeconds) (API=$($apiProc.Id), SF=$($sfProc.Id), WK=$($wkProc.Id), LAN=$lanStorefrontUrl)."

  Write-Host ''
  Write-Host '=========================================================================' -ForegroundColor Green
  Write-Host "  RIVERRIDGE READY IN $(Format-Duration $totalSw.Elapsed.TotalSeconds)" -ForegroundColor Green
  Write-Host '=========================================================================' -ForegroundColor Green
  Write-Host "  Customer Storefront (Host PC):   $localStorefrontUrl" -ForegroundColor White
  if ($lanStorefrontUrl) {
    Write-Host "  Customer Storefront (Wi-Fi LAN): $lanStorefrontUrl  [$($lanInfo.AdapterName)]" -ForegroundColor Cyan
  } else {
    Write-Host '  Customer Storefront (Wi-Fi LAN): Unavailable (Offline / No private LAN IPv4 active)' -ForegroundColor Yellow
  }
  Write-Host "  Worker Portal (Host PC Only):    $workerUrl" -ForegroundColor White
  Write-Host "  Express API (Loopback Only):     http://127.0.0.1:${targetApiPort}" -ForegroundColor DarkGray
  Write-Host "  PostgreSQL (Loopback Target):    $($parsedDb.MaskedUrl)" -ForegroundColor DarkGray
  Write-Host ''
  if (-not $QuietQr) {
    Write-Host "  Mobile QR Code ($qrTarget):" -ForegroundColor White
    foreach ($line in $qrOutput) { Write-Host $line -ForegroundColor White }
    Write-Host "  QR Poster HTML: $qrHtmlPath" -ForegroundColor DarkGray
    Write-Host "  QR Vector SVG:  $qrSvgPath" -ForegroundColor DarkGray
    Write-Host ''
  }
  if ($lanStorefrontUrl -and -not $firewallAllow) {
    Write-Host "  [FIREWALL NOTE] Inbound Windows Firewall allow rule for TCP $targetStorefrontPort not detected." -ForegroundColor Yellow
    Write-Host "  If phones on Wi-Fi cannot connect, run PowerShell as Administrator once:" -ForegroundColor Gray
    Write-Host "    New-NetFirewallRule -DisplayName 'RIVERRIDGE Storefront LAN' -Direction Inbound -Protocol TCP -LocalPort $targetStorefrontPort -Action Allow -Profile Private" -ForegroundColor DarkCyan
    Write-Host ''
  }
  Write-Host '  Demo Accounts: see handover\DEMO_SCENARIOS.md (separate Customer & Worker logins).' -ForegroundColor DarkGray
  Write-Host '  Stop Servers:  double-click STOP_RIVERRIDGE.cmd or run .\scripts\stop.ps1' -ForegroundColor DarkGray
  Write-Host '=========================================================================' -ForegroundColor Green
  Write-Host ''

  if ($OpenBrowser) {
    Start-Process $localStorefrontUrl | Out-Null
    Start-Process $workerUrl | Out-Null
  }
} finally {
  if ($null -eq $prevNodeEnv) { Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue } else { $env:NODE_ENV = $prevNodeEnv }
  if ($null -eq $prevPort) { Remove-Item Env:PORT -ErrorAction SilentlyContinue } else { $env:PORT = $prevPort }
  if ($null -eq $prevApiPort) { Remove-Item Env:API_PORT -ErrorAction SilentlyContinue } else { $env:API_PORT = $prevApiPort }
  if ($null -eq $prevApiUrl) { Remove-Item Env:API_URL -ErrorAction SilentlyContinue } else { $env:API_URL = $prevApiUrl }
  if ($null -eq $prevCookieSecure) { Remove-Item Env:COOKIE_SECURE -ErrorAction SilentlyContinue } else { $env:COOKIE_SECURE = $prevCookieSecure }
  if ($null -eq $prevStorefrontPort) { Remove-Item Env:STOREFRONT_PORT -ErrorAction SilentlyContinue } else { $env:STOREFRONT_PORT = $prevStorefrontPort }
  if ($null -eq $prevWorkerPort) { Remove-Item Env:WORKER_PORT -ErrorAction SilentlyContinue } else { $env:WORKER_PORT = $prevWorkerPort }
}

Exit-Launcher 0
