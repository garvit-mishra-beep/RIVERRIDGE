# RIVERRIDGE - Local Cryptographic Secret Generator
param(
  [switch]$Force,
  [switch]$SyncApps
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\common.ps1')

$root = Get-RiverridgeRoot
$envPath = Join-Path $root '.env'
$examplePath = Join-Path $root '.env.example'

if (-not (Test-Path -LiteralPath $envPath)) {
  if (-not (Test-Path -LiteralPath $examplePath)) {
    throw '.env.example template not found.'
  }
  Copy-Item -LiteralPath $examplePath -Destination $envPath
}

function New-HexSecret {
  param([int]$ByteLength = 32)
  $bytes = New-Object byte[] $ByteLength
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
}

$secretKeys = @(
  'CUSTOMER_SESSION_SECRET',
  'WORKER_SESSION_SECRET',
  'CSRF_SECRET',
  'INTERNAL_API_SECRET'
)
$demoPasswordKeys = @(
  'DEMO_OWNER_PASSWORD',
  'DEMO_MANAGER_PASSWORD',
  'DEMO_INVENTORY_PASSWORD',
  'DEMO_QC_PASSWORD',
  'DEMO_CUSTOMER_PASSWORD'
)

$lines = Get-Content -LiteralPath $envPath -Encoding UTF8
$updated = New-Object System.Collections.Generic.List[string]
$changedCount = 0

foreach ($line in $lines) {
  $matchedSecret = $false
  foreach ($key in $secretKeys) {
    if ($line -match "^${key}=(.*)$") {
      $matchedSecret = $true
      $rawVal = $Matches[1].Trim().Trim('"').Trim("'")
      $isPlaceholder = ($rawVal.StartsWith('<GENERATE_') -or $rawVal -like '*dev_local*')
      if ($Force -or $isPlaceholder -or $rawVal.Length -lt 32) {
        $newVal = New-HexSecret
        $updated.Add("${key}=`"${newVal}`"")
        $changedCount++
      } else {
        $updated.Add($line)
      }
      break
    }
  }
  if (-not $matchedSecret) {
    foreach ($dKey in $demoPasswordKeys) {
      if ($line -match "^${dKey}=(.*)$") {
        $matchedSecret = $true
        $rawVal = $Matches[1].Trim().Trim('"').Trim("'")
        $isPlaceholder = ($rawVal.StartsWith('<SET_') -or [string]::IsNullOrWhiteSpace($rawVal))
        if ($Force -or $isPlaceholder) {
          $newPwd = "RrLocal#$(New-HexSecret -ByteLength 12)"
          $updated.Add("${dKey}=`"${newPwd}`"")
          $changedCount++
        } else {
          $updated.Add($line)
        }
        break
      }
    }
  }
  if (-not $matchedSecret) {
    $updated.Add($line)
  }
}

$updated | Set-Content -LiteralPath $envPath -Encoding UTF8

if ($SyncApps) {
  foreach ($appRel in @('apps\api\.env', 'apps\storefront\.env', 'apps\worker-portal\.env')) {
    $appEnv = Join-Path $root $appRel
    Copy-Item -LiteralPath $envPath -Destination $appEnv -Force
  }
}

Write-LauncherLog -Component 'SECRETS' -Level 'INFO' -Message "Processed local secrets (rotated/initialized=$changedCount, syncApps=$SyncApps)."
Write-Host "  [SECRETS] Processed .env secrets (updated: $changedCount, SyncApps: $SyncApps)" -ForegroundColor Cyan
