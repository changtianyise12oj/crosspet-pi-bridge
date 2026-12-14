param(
  [string]$PiAgentDir = "",
  [string]$CrossPetInstallDir = "",
  [string]$CrossPetDataDir = "",
  [switch]$SkipCrossPetSettings,
  [switch]$SkipRestart
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# 1. Install Pi extension
if ([string]::IsNullOrWhiteSpace($PiAgentDir)) {
  if (-not [string]::IsNullOrWhiteSpace($env:PI_CODING_AGENT_DIR)) {
    $PiAgentDir = $env:PI_CODING_AGENT_DIR
  } else {
    $PiAgentDir = Join-Path $env:USERPROFILE ".pi\agent"
  }
}

$extDir = Join-Path $PiAgentDir "extensions"
New-Item -ItemType Directory -Force -Path $extDir | Out-Null
$extDst = Join-Path $extDir "crosspet-bridge.ts"
Copy-Item -LiteralPath (Join-Path $repoRoot "extension\crosspet-bridge.ts") $extDst -Force
Write-Output "INSTALLED_PI_EXTENSION=$extDst"

# 2. Optionally install CrossPet Settings -> Integrations row (served same-origin via https://crosspet.app/)
if (-not $SkipCrossPetSettings) {
  if ([string]::IsNullOrWhiteSpace($CrossPetDataDir)) {
    $CrossPetDataDir = Join-Path $env:LOCALAPPDATA "CrossPet"
  }
  if ([string]::IsNullOrWhiteSpace($CrossPetInstallDir)) {
    $hintFile = Join-Path $CrossPetDataDir "windows-install-path.txt"
    if (Test-Path -LiteralPath $hintFile) {
      $exeHint = (Get-Content -LiteralPath $hintFile -Raw -Encoding UTF8).Trim()
      if ($exeHint -and (Test-Path -LiteralPath $exeHint)) {
        $CrossPetInstallDir = Split-Path -Parent $exeHint
      }
    }
    if ([string]::IsNullOrWhiteSpace($CrossPetInstallDir)) {
      $CrossPetInstallDir = Join-Path $env:LOCALAPPDATA "Programs\CrossPet"
    }
  }

  $webDir = Join-Path $CrossPetInstallDir "web"
  $settingsHtml = Join-Path $webDir "settings.html"
  if (-not (Test-Path -LiteralPath $settingsHtml)) {
    throw "CrossPet settings.html not found: $settingsHtml (use -CrossPetInstallDir or -SkipCrossPetSettings)"
  }

  $webPluginDir = Join-Path $webDir "pi-bridge"
  New-Item -ItemType Directory -Force -Path $webPluginDir | Out-Null
  Copy-Item -LiteralPath (Join-Path $repoRoot "crosspet-web\pi-settings.js") (Join-Path $webPluginDir "pi-settings.js") -Force

  # Seed web/pi-bridge/state.json from existing state/seen-pi & state/pi-host.json if present
  $stateDir = Join-Path $CrossPetDataDir "state"
  $seenAt = $null
  $seenFile = Join-Path $stateDir "seen-pi"
  if (Test-Path -LiteralPath $seenFile) {
    $rawSeen = (Get-Content -LiteralPath $seenFile -Raw -Encoding UTF8).Trim()
    $parsedSeen = 0
    if ([long]::TryParse($rawSeen, [ref]$parsedSeen) -and $parsedSeen -gt 0) { $seenAt = $parsedSeen }
  }
  $hostObj = $null
  $hostFile = Join-Path $stateDir "pi-host.json"
  if (Test-Path -LiteralPath $hostFile) {
    try { $hostObj = Get-Content -LiteralPath $hostFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch {}
  }
  $seedObj = [ordered]@{
    seenAt = $seenAt
    character = if ($hostObj) { $hostObj.character } else { $null }
    provider = if ($hostObj) { $hostObj.provider } else { "" }
    model = if ($hostObj) { $hostObj.model } else { "" }
    ts = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  }
  [System.IO.File]::WriteAllText((Join-Path $webPluginDir "state.json"), ($seedObj | ConvertTo-Json -Compress), $utf8NoBom)

  $tag = '<script src="pi-bridge/pi-settings.js"></script>'
  $html = [System.IO.File]::ReadAllText($settingsHtml, $utf8NoBom)
  $html = [regex]::Replace($html, '(?m)^\s*<script\s+src="https://crosspet\.data/pi-bridge/pi-settings\.js"></script>\r?\n?', '')
  if ($html -notmatch 'src="pi-bridge/pi-settings\.js"') {
    $patched = $html -replace '</body>', "$tag`r`n</body>"
    [System.IO.File]::WriteAllText($settingsHtml, $patched, $utf8NoBom)
    Write-Output "PATCHED=$settingsHtml"
  } else {
    [System.IO.File]::WriteAllText($settingsHtml, $html, $utf8NoBom)
    Write-Output "ALREADY_PATCHED=$settingsHtml"
  }

  if (-not $SkipRestart) {
    $cpExe = Join-Path $CrossPetInstallDir "CrossPet.exe"
    if (Test-Path -LiteralPath $cpExe) {
      $running = @(Get-Process -Name "CrossPet" -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $cpExe })
      if ($running.Count -gt 0) {
        $running | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
        Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "`"$cpExe`"" } | Out-Null
        Write-Output "RESTARTED_CROSSPET=OK"
      }
    }
  }
}

Write-Output "INSTALL_DONE=OK"
