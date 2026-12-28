# RIVERRIDGE - Safe Launcher-Tracked Process Stopper
param(
  [switch]$ForcePorts,
  [switch]$PauseOnExit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

Ensure-RiverridgeDirectories

function Exit-Stopper {
  param([int]$Code = 0)
  if ($PauseOnExit) {
    Read-Host 'Press Enter to close'
  }
  exit $Code
}

Write-Host ''
Write-Host '  RIVERRIDGE - Stopping Application Services' -ForegroundColor White
Write-Host '  ------------------------------------------' -ForegroundColor DarkGray

$registry = Read-ProcessRegistry
$stoppedAny = $false

if ($registry) {
  $entries = @(
    @{ Name = 'Customer Storefront'; Pid = [int]$registry.storefrontPid; Port = [int]$registry.storefrontPort },
    @{ Name = 'Worker Portal';       Pid = [int]$registry.workerPid;     Port = [int]$registry.workerPort },
    @{ Name = 'Express API';         Pid = [int]$registry.apiPid;        Port = [int]$registry.apiPort }
  )

  foreach ($item in $entries) {
    $procId = $item.Pid
    if ($procId -gt 0 -and (Test-PidRunning -ProcessId $procId)) {
      Write-Host "  [STOP] Terminating $($item.Name) (PID $procId, Port $($item.Port))..." -ForegroundColor Cyan
      Stop-Process -Id $procId -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 400
      if (Test-PidRunning -ProcessId $procId) {
        & taskkill /PID $procId /T /F 2>$null | Out-Null
        Start-Sleep -Milliseconds 300
      }
      $stoppedAny = $true
    } else {
      Write-Host "  [OK] $($item.Name) already stopped." -ForegroundColor DarkGray
    }
  }
  Remove-ProcessRegistry
} else {
  Write-Host '  [INFO] No tracked RIVERRIDGE process registry found (logs/launcher/processes.json).' -ForegroundColor Yellow
}

if ($ForcePorts) {
  $envMap = Import-RiverridgeEnv
  $ports = @(
    $(if ($envMap.ContainsKey('STOREFRONT_PORT')) { [int]$envMap['STOREFRONT_PORT'] } else { 3000 }),
    $(if ($envMap.ContainsKey('WORKER_PORT')) { [int]$envMap['WORKER_PORT'] } else { 3001 }),
    $(if ($envMap.ContainsKey('API_PORT')) { [int]$envMap['API_PORT'] } else { 5000 })
  )
  foreach ($port in $ports) {
    foreach ($ownerPid in (Get-ListeningPidsOnPort -Port $port)) {
      Write-Host "  [FORCE] Releasing Port $port (PID $ownerPid)..." -ForegroundColor Yellow
      & taskkill /PID $ownerPid /T /F 2>$null | Out-Null
      $stoppedAny = $true
    }
  }
}

Write-LauncherLog -Component 'STOP' -Level 'INFO' -Message "Stop sequence complete (stopped=$stoppedAny, forcePorts=$ForcePorts)."
Write-Host '  [DONE] Application services stopped. PostgreSQL remains running untouched.' -ForegroundColor Green
Write-Host ''

Exit-Stopper 0
