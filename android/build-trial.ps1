param([string]$ToolsRoot = "$env:LOCALAPPDATA\G2WAndroidTools")
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskSdk = Join-Path $ToolsRoot 'sdk'
$taskJavaRoot = Join-Path $ToolsRoot 'java'
if (Test-Path $taskJavaRoot) {
    $taskJdk = Get-ChildItem -LiteralPath $taskJavaRoot -Directory | Select-Object -First 1
    if ($taskJdk) { $env:JAVA_HOME = $taskJdk.FullName }
}
if (Test-Path $taskSdk) { $env:ANDROID_HOME = $taskSdk }
if (-not $env:JAVA_HOME -or -not $env:ANDROID_HOME) { throw 'Set JAVA_HOME to JDK 17 and ANDROID_HOME to an Android SDK with platform 35 and build-tools 35.0.0.' }
Push-Location $PSScriptRoot
try {
    & '.\gradlew.bat' --no-daemon :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
    if ($LASTEXITCODE -ne 0) { throw 'Android verification/build failed' }
    $taskArtifacts = Join-Path $taskRoot 'artifacts\android'
    New-Item -ItemType Directory -Force -Path $taskArtifacts | Out-Null
    $taskApk = Join-Path $taskArtifacts 'mister-clothing-trial-0.1.apk'
    Copy-Item -LiteralPath '.\app\build\outputs\apk\debug\app-debug.apk' -Destination $taskApk -Force
    Get-FileHash -LiteralPath $taskApk -Algorithm SHA256
} finally { Pop-Location }
