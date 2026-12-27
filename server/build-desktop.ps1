$ErrorActionPreference = 'Stop'
$serverDirectory = $PSScriptRoot
$python = Join-Path $serverDirectory '.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $python)) {
  throw 'Create server\.venv and install server\requirements-build.txt before packaging the desktop app.'
}

Push-Location $serverDirectory
try {
  & $python -m PyInstaller --clean --noconfirm --distpath dist --workpath build orbit-chess-api.spec
  if ($LASTEXITCODE -ne 0) {
    throw "PyInstaller failed with exit code $LASTEXITCODE."
  }
} finally {
  Pop-Location
}
