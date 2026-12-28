param(
  [switch]$SkipWindows,
  [switch]$SkipAndroid,
  [switch]$AndroidRelease
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$serverDirectory = Join-Path $root 'server'
$mobileDirectory = Join-Path $root 'mobile'
$desktopDirectory = Join-Path $root 'desktop'
$python = (Get-Command python -ErrorAction Stop).Source

function Invoke-Checked {
  param(
    [string]$FilePath,
    [string[]]$Arguments,
    [string]$WorkingDirectory
  )

  Push-Location $WorkingDirectory
  try {
    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "Command failed ($LASTEXITCODE): $FilePath $($Arguments -join ' ')"
    }
  } finally {
    Pop-Location
  }
}

if (-not $SkipWindows) {
  $venvPython = Join-Path $serverDirectory '.venv\Scripts\python.exe'
  if (-not (Test-Path -LiteralPath $venvPython)) {
    Invoke-Checked -FilePath $python -Arguments @('-m', 'venv', '.venv') -WorkingDirectory $serverDirectory
  }

  Invoke-Checked -FilePath $venvPython -Arguments @('-m', 'pip', 'install', '--no-cache-dir', '-r', 'requirements-build.txt') -WorkingDirectory $serverDirectory
  Invoke-Checked -FilePath 'powershell.exe' -Arguments @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'build-desktop.ps1') -WorkingDirectory $serverDirectory

  Invoke-Checked -FilePath 'npm.cmd' -Arguments @('ci') -WorkingDirectory $mobileDirectory
  $mobileEnvFile = Join-Path $mobileDirectory '.env'
  if (-not (Test-Path -LiteralPath $mobileEnvFile)) {
    Copy-Item -LiteralPath (Join-Path $mobileDirectory '.env.example') -Destination $mobileEnvFile
  }
  Invoke-Checked -FilePath 'npm.cmd' -Arguments @('run', 'build:web') -WorkingDirectory $mobileDirectory

  $rendererDirectory = Join-Path $desktopDirectory 'renderer'
  $apiDirectory = Join-Path $desktopDirectory 'build-input\api'
  if (Test-Path -LiteralPath $rendererDirectory) {
    $resolvedDesktop = (Resolve-Path -LiteralPath $desktopDirectory).Path.TrimEnd('\') + '\'
    $resolvedRenderer = (Resolve-Path -LiteralPath $rendererDirectory).Path
    if (-not $resolvedRenderer.StartsWith($resolvedDesktop, [System.StringComparison]::OrdinalIgnoreCase)) {
      throw "Refusing to clean renderer outside desktop project: $resolvedRenderer"
    }
    Remove-Item -LiteralPath $rendererDirectory -Recurse -Force
  }
  New-Item -ItemType Directory -Path $rendererDirectory -Force | Out-Null
  Copy-Item -Path (Join-Path $mobileDirectory 'dist\*') -Destination $rendererDirectory -Recurse -Force
  New-Item -ItemType Directory -Path $apiDirectory -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $serverDirectory 'dist\orbit-chess-api.exe') -Destination (Join-Path $apiDirectory 'orbit-chess-api.exe') -Force

  Invoke-Checked -FilePath 'npm.cmd' -Arguments @('ci') -WorkingDirectory $desktopDirectory
  Invoke-Checked -FilePath 'npm.cmd' -Arguments @('run', 'package:win') -WorkingDirectory $desktopDirectory
}

if (-not $SkipAndroid) {
  if ($AndroidRelease) {
    Invoke-Checked -FilePath 'npm.cmd' -Arguments @('run', 'build:apk') -WorkingDirectory $mobileDirectory
  } else {
    Invoke-Checked -FilePath 'npm.cmd' -Arguments @('run', 'build:apk:local') -WorkingDirectory $mobileDirectory
  }
}

Write-Host 'Release build steps finished.'
if (-not $SkipWindows) {
  Write-Host "Windows installer: $(Join-Path $root 'artifacts\desktop\Orbit-Chess-Setup-1.0.0.exe')"
}
if (-not $SkipAndroid) {
  if ($AndroidRelease) {
    Write-Host 'EAS prints the APK download URL when the Android build completes.'
  } else {
    Write-Host "Local test APK: $(Join-Path $mobileDirectory 'android\app\build\outputs\apk\release\app-release.apk')"
  }
}
