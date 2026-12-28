$ErrorActionPreference = 'Stop'
$mobileDirectory = $PSScriptRoot
$repositoryDirectory = Split-Path -Parent $mobileDirectory
$androidDirectory = Join-Path $mobileDirectory 'android'
$envFile = Join-Path $mobileDirectory '.env'
if (-not (Test-Path -LiteralPath $envFile)) {
  Copy-Item -LiteralPath (Join-Path $mobileDirectory '.env.example') -Destination $envFile
}

$sdkDirectory = $env:ANDROID_HOME
if (-not $sdkDirectory -or -not (Test-Path -LiteralPath $sdkDirectory)) {
  $sdkDirectory = $env:ANDROID_SDK_ROOT
}
if (-not $sdkDirectory -or -not (Test-Path -LiteralPath $sdkDirectory)) {
  $sdkDirectory = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
if (-not (Test-Path -LiteralPath $sdkDirectory)) {
  throw 'Android SDK not found. Install Android Studio or set ANDROID_HOME to your SDK folder.'
}

$ndkVersion = '27.1.12297006'
$ndkDirectory = Join-Path $sdkDirectory "ndk\$ndkVersion"
if (-not (Test-Path -LiteralPath $ndkDirectory)) {
  throw "Android NDK $ndkVersion not found under $sdkDirectory. Install it with Android Studio SDK Manager."
}

if ($ndkDirectory.Contains(' ')) {
  $noSpaceNdkDirectory = Join-Path $repositoryDirectory ".android-ndk\$ndkVersion"
  if (-not (Test-Path -LiteralPath $noSpaceNdkDirectory)) {
    New-Item -ItemType Directory -Path (Split-Path -Parent $noSpaceNdkDirectory) -Force | Out-Null
    Write-Host "Copying the Android NDK to a no-space path for the Windows C++ linker: $noSpaceNdkDirectory"
    Copy-Item -LiteralPath $ndkDirectory -Destination $noSpaceNdkDirectory -Recurse
  }
  $ndkDirectory = $noSpaceNdkDirectory
}

$env:ANDROID_HOME = $sdkDirectory
$env:ANDROID_SDK_ROOT = $sdkDirectory

Push-Location $mobileDirectory
try {
  & npx.cmd expo prebuild --platform android --no-install
  if ($LASTEXITCODE -ne 0) {
    throw "Expo prebuild failed with exit code $LASTEXITCODE."
  }

  $gradlePropertiesPath = Join-Path $androidDirectory 'gradle.properties'
  $gradleProperties = Get-Content -LiteralPath $gradlePropertiesPath -Raw
  $gradleProperties = [regex]::Replace($gradleProperties, '(?m)^newArchEnabled=.*$', 'newArchEnabled=false')
  Set-Content -LiteralPath $gradlePropertiesPath -Value $gradleProperties -Encoding Ascii

  $sdkPath = (Resolve-Path -LiteralPath $sdkDirectory).Path.Replace('\', '/')
  $ndkPath = (Resolve-Path -LiteralPath $ndkDirectory).Path.Replace('\', '/')
  Set-Content -LiteralPath (Join-Path $androidDirectory 'local.properties') -Value @("sdk.dir=$sdkPath", "ndk.dir=$ndkPath") -Encoding Ascii

  Push-Location $androidDirectory
  try {
    & .\gradlew.bat assembleRelease
    if ($LASTEXITCODE -ne 0) {
      throw "Gradle APK build failed with exit code $LASTEXITCODE."
    }
  } finally {
    Pop-Location
  }
} finally {
  Pop-Location
}
