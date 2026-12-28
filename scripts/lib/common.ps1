# Shared helper functions for RIVERRIDGE Windows operational scripts.
Set-StrictMode -Version Latest

$script:RiverridgeRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

function Get-RiverridgeRoot {
  return $script:RiverridgeRoot
}

function Ensure-RiverridgeDirectories {
  $root = Get-RiverridgeRoot
  $dirs = @(
    'logs',
    'logs\api',
    'logs\storefront',
    'logs\worker',
    'logs\launcher',
    'logs\backup',
    'logs\setup',
    'backups',
    'storage\uploads'
  )
  foreach ($rel in $dirs) {
    $full = Join-Path $root $rel
    if (-not (Test-Path -LiteralPath $full)) {
      New-Item -ItemType Directory -Path $full -Force | Out-Null
    }
  }
}

function Write-LauncherLog {
  param(
    [Parameter(Mandatory = $true)][string]$Component,
    [Parameter(Mandatory = $true)][ValidateSet('INFO', 'WARN', 'ERROR', 'SUCCESS')][string]$Level,
    [Parameter(Mandatory = $true)][string]$Message
  )
  Ensure-RiverridgeDirectories
  $logFile = Join-Path (Get-RiverridgeRoot) 'logs\launcher\launcher.log'
  $ts = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
  $line = "[$ts] [$Level] [$Component] $Message"
  Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8
}

function Read-EnvMap {
  param([string]$EnvPath = (Join-Path (Get-RiverridgeRoot) '.env'))
  $map = @{}
  if (-not (Test-Path -LiteralPath $EnvPath)) {
    return $map
  }
  foreach ($rawLine in (Get-Content -LiteralPath $EnvPath -Encoding UTF8)) {
    $line = $rawLine.Trim()
    if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith('#')) {
      continue
    }
    $eqIdx = $line.IndexOf('=')
    if ($eqIdx -gt 0) {
      $key = $line.Substring(0, $eqIdx).Trim()
      $val = $line.Substring($eqIdx + 1).Trim()
      if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
        $val = $val.Substring(1, $val.Length - 2)
      }
      $map[$key] = $val
    }
  }
  return $map
}

function Import-RiverridgeEnv {
  param([string]$EnvPath = (Join-Path (Get-RiverridgeRoot) '.env'))
  $map = Read-EnvMap -EnvPath $EnvPath
  foreach ($key in $map.Keys) {
    Set-Item -Path "Env:$key" -Value $map[$key]
  }
  return $map
}

function Parse-PostgreSqlUrl {
  param([Parameter(Mandatory = $true)][string]$Url)
  if ($Url -match '^postgresql:\/\/([^:]+):([^@]+)@([^:\/]+):(\d+)\/([^?]+)(.*)$') {
    $user = $Matches[1]
    $pass = $Matches[2]
    $dbHost = $Matches[3]
    $port = [int]$Matches[4]
    $db = $Matches[5]
    $query = $Matches[6]
    return [PSCustomObject]@{
      User      = $user
      Password  = $pass
      Host      = $dbHost
      Port      = $port
      Database  = $db
      Query     = $query
      MaskedUrl = "postgresql://${user}:***@${dbHost}:${port}/${db}${query}"
    }
  }
  throw "Invalid DATABASE_URL format. Expected postgresql://user:pass@host:port/db"
}

function Find-PostgreSqlBin {
  if ($env:PG_BIN_DIR -and (Test-Path -LiteralPath (Join-Path $env:PG_BIN_DIR 'pg_dump.exe'))) {
    return $env:PG_BIN_DIR
  }
  $candidates = @(
    'C:\Program Files\PostgreSQL\19\bin',
    'C:\Program Files\PostgreSQL\18\bin',
    'C:\Program Files\PostgreSQL\17\bin',
    'C:\Program Files\PostgreSQL\16\bin'
  )
  foreach ($dir in $candidates) {
    if (Test-Path -LiteralPath (Join-Path $dir 'pg_dump.exe')) {
      return $dir
    }
  }
  $cmd = Get-Command 'pg_dump.exe' -ErrorAction SilentlyContinue
  if ($cmd) {
    return (Split-Path -Parent $cmd.Source)
  }
  return $null
}

function Test-PrivateLanIPv4 {
  param([string]$Ip)
  if ($Ip -match '^(\d+)\.(\d+)\.(\d+)\.(\d+)$') {
    $a = [int]$Matches[1]
    $b = [int]$Matches[2]
    if ($a -eq 10) { return $true }
    if ($a -eq 172 -and $b -ge 16 -and $b -le 31) { return $true }
    if ($a -eq 192 -and $b -eq 168) { return $true }
  }
  return $false
}

function Get-ActiveLanIPv4 {
  try {
    $upAdapters = Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object {
      $_.Status -eq 'Up' -and
      $_.InterfaceDescription -notmatch 'Hyper-V|WSL|Docker|VMware|VirtualBox|WireGuard|TAP|Loopback|VPN|utun' -and
      $_.Name -notmatch 'vEthernet|WSL|Docker|VMware|VirtualBox|utun|Loopback'
    }
    $upAliases = @($upAdapters | ForEach-Object { $_.Name })

    $ipConfigs = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
      $_.IPAddress -ne '127.0.0.1' -and
      $_.IPAddress -notlike '169.254.*' -and
      $_.AddressState -eq 'Preferred' -and
      (Test-PrivateLanIPv4 -Ip $_.IPAddress) -and
      ($upAliases.Count -eq 0 -or $upAliases -contains $_.InterfaceAlias)
    }

    $prioritized = @($ipConfigs | Sort-Object @{
        Expression = {
          if ($_.InterfaceAlias -match 'Wi-Fi|Wireless|WLAN') { 0 }
          elseif ($_.InterfaceAlias -match 'Ethernet') { 1 }
          else { 2 }
        }
      }, InterfaceIndex)

    if ($prioritized.Count -gt 0) {
      return [PSCustomObject]@{
        PrimaryIp   = $prioritized[0].IPAddress
        AdapterName = $prioritized[0].InterfaceAlias
        Candidates  = @($prioritized | ForEach-Object { [PSCustomObject]@{ Ip = $_.IPAddress; Adapter = $_.InterfaceAlias } })
      }
    }
  } catch {
    # Fallback cleanly below
  }
  return [PSCustomObject]@{
    PrimaryIp   = $null
    AdapterName = $null
    Candidates  = @()
  }
}

function Get-ProcessRegistryPath {
  return (Join-Path (Get-RiverridgeRoot) 'logs\launcher\processes.json')
}

function Read-ProcessRegistry {
  $path = Get-ProcessRegistryPath
  if (-not (Test-Path -LiteralPath $path)) {
    return $null
  }
  try {
    return (Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json)
  } catch {
    return $null
  }
}

function Save-ProcessRegistry {
  param([Parameter(Mandatory = $true)][hashtable]$State)
  Ensure-RiverridgeDirectories
  $path = Get-ProcessRegistryPath
  ($State | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath $path -Encoding UTF8
}

function Remove-ProcessRegistry {
  $path = Get-ProcessRegistryPath
  if (Test-Path -LiteralPath $path) {
    Remove-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
  }
}

function Test-PidRunning {
  param([int]$ProcessId)
  if ($ProcessId -le 0) { return $false }
  $p = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
  return ($null -ne $p)
}

function Get-ListeningPidsOnPort {
  param([Parameter(Mandatory = $true)][int]$Port)
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if (-not $conns) { return @() }
  return @($conns | Select-Object -ExpandProperty OwningProcess -Unique)
}

function Wait-HttpEndpoint {
  param(
    [Parameter(Mandatory = $true)][string]$Url,
    [int]$TimeoutSeconds = 60,
    [int]$PollIntervalMs = 350
  )
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
      if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 400) {
        return $true
      }
    } catch {
      # Retry until deadline
    }
    Start-Sleep -Milliseconds $PollIntervalMs
  }
  return $false
}

function Get-BuildStalenessInfo {
  $root = Get-RiverridgeRoot
  $artifacts = @(
    (Join-Path $root 'apps\api\dist\apps\api\src\index.js'),
    (Join-Path $root 'apps\storefront\.next\BUILD_ID'),
    (Join-Path $root 'apps\worker-portal\.next\BUILD_ID')
  )
  foreach ($art in $artifacts) {
    if (-not (Test-Path -LiteralPath $art)) {
      return [PSCustomObject]@{
        NeedsBuild        = $true
        Reason            = "Missing compiled artifact: $art"
        OldestArtifactUtc = $null
        NewestSourceUtc   = $null
      }
    }
  }

  $oldestArt = ($artifacts | ForEach-Object { (Get-Item -LiteralPath $_).LastWriteTimeUtc } | Sort-Object | Select-Object -First 1)
  $sourceRoots = @(
    (Join-Path $root 'apps\api\src'),
    (Join-Path $root 'apps\storefront\app'),
    (Join-Path $root 'apps\storefront\components'),
    (Join-Path $root 'apps\storefront\lib'),
    (Join-Path $root 'apps\worker-portal\app'),
    (Join-Path $root 'apps\worker-portal\components'),
    (Join-Path $root 'apps\worker-portal\lib'),
    (Join-Path $root 'packages')
  )
  $newestSrc = $null
  foreach ($srcRoot in $sourceRoots) {
    if (-not (Test-Path -LiteralPath $srcRoot)) { continue }
    $latest = Get-ChildItem -LiteralPath $srcRoot -Recurse -File -Include '*.ts', '*.tsx', '*.css', '*.prisma' -ErrorAction SilentlyContinue |
      Where-Object { $_.FullName -notmatch '\\node_modules\\|\\\.next\\|\\dist\\' } |
      Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
    if ($latest -and ($null -eq $newestSrc -or $latest.LastWriteTimeUtc -gt $newestSrc)) {
      $newestSrc = $latest.LastWriteTimeUtc
    }
  }

  if ($newestSrc -and $newestSrc -gt $oldestArt) {
    return [PSCustomObject]@{
      NeedsBuild        = $true
      Reason            = "Source modified ($($newestSrc.ToString('s'))) after last build ($($oldestArt.ToString('s')))."
      OldestArtifactUtc = $oldestArt
      NewestSourceUtc   = $newestSrc
    }
  }

  return [PSCustomObject]@{
    NeedsBuild        = $false
    Reason            = 'Compiled artifacts are up to date.'
    OldestArtifactUtc = $oldestArt
    NewestSourceUtc   = $newestSrc
  }
}

function Format-Duration {
  param([double]$Seconds)
  if ($Seconds -lt 1) { return "$([math]::Round($Seconds * 1000)) ms" }
  return "$([math]::Round($Seconds, 2)) s"
}
