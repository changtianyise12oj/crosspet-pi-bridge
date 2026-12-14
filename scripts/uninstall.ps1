param(
  [string]$PiAgentDir = "",
  [string]$CrossPetInstallDir = "",
  [string]$CrossPetDataDir = "",
  [switch]$SkipRestart
)

$ErrorActionPreference = "Stop"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# 1. Remove Pi extension
if ([string]::IsNullOrWhiteSpace($PiAgentDir)) {
  if (-not [string]::IsNullOrWhiteSpace($env:PI_CODING_AGENT_DIR)) {
    $PiAgentDir = $env:PI_CODING_AGENT_DIR
  } else {
    $PiAgentDir = Join-Path $env:USERPROFILE ".pi\agent"
  }
}
$extPath = Join-Path $PiAgentDir "extensions\crosspet-bridge.ts"
if (Test-Path -LiteralPath $extPath) {
  Remove-Item -LiteralPath $extPath -Force
  Write-Output "REMOVED_PI_EXTENSION=$extPath"
}

# 2. Unpatch CrossPet settings.html and remove pi-bridge folder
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
if (Test-Path -LiteralPath $settingsHtml) {
  $html = [System.IO.File]::ReadAllText($settingsHtml, $utf8NoBom)
  $cleaned = [regex]::Replace($html, '(?m)^\s*<script\s+src="(https://crosspet\.data/)?pi-bridge/pi-settings\.js"></script>\r?\n?', '')
  if ($cleaned -ne $html) {
    [System.IO.File]::WriteAllText($settingsHtml, $cleaned, $utf8NoBom)
    Write-Output "UNPATCHED=$settingsHtml"
  }
}

foreach ($dir in @((Join-Path $webDir "pi-bridge"), (Join-Path $CrossPetDataDir "pi-bridge"))) {
  if (Test-Path -LiteralPath $dir) {
    Remove-Item -LiteralPath $dir -Recurse -Force
    Write-Output "REMOVED_DIR=$dir"
  }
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

Write-Output "UNINSTALL_DONE=OK"
