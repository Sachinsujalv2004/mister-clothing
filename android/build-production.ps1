param([string]$ToolsRoot = "$env:LOCALAPPDATA\G2WAndroidTools")
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskSdk = Join-Path $ToolsRoot 'sdk'
$taskJavaRoot = Join-Path $ToolsRoot 'java'
$taskSigning = Join-Path $ToolsRoot 'signing'
$taskKey = Join-Path $taskSigning 'mister-clothing-release.p12'
$taskCredentials = Join-Path $taskSigning 'mister-clothing-release.json'
if (Test-Path $taskJavaRoot) {
    $taskJdk = Get-ChildItem -LiteralPath $taskJavaRoot -Directory | Select-Object -First 1
    if ($taskJdk) { $env:JAVA_HOME = $taskJdk.FullName }
}
if (Test-Path $taskSdk) { $env:ANDROID_HOME = $taskSdk }
if (-not $env:JAVA_HOME -or -not $env:ANDROID_HOME) { throw 'Set JAVA_HOME to JDK 17 and ANDROID_HOME to Android SDK 36.' }
New-Item -ItemType Directory -Force -Path $taskSigning | Out-Null
if (-not (Test-Path $taskKey)) {
    $taskPassword = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
    & (Join-Path $env:JAVA_HOME 'bin\keytool.exe') -genkeypair -storetype PKCS12 -keystore $taskKey -storepass $taskPassword -keypass $taskPassword -alias mister-clothing -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Mister Clothing, O=Mister Clothing, C=IN'
    if ($LASTEXITCODE -ne 0) { throw 'Could not create release signing key' }
    @{storePassword=$taskPassword;keyPassword=$taskPassword}|ConvertTo-Json|Set-Content -LiteralPath $taskCredentials -Encoding UTF8
}
$taskSecrets = Get-Content -LiteralPath $taskCredentials -Raw | ConvertFrom-Json
$env:G2W_RELEASE_KEYSTORE = $taskKey
$env:G2W_RELEASE_STORE_PASSWORD = $taskSecrets.storePassword
$env:G2W_RELEASE_KEY_PASSWORD = $taskSecrets.keyPassword
$env:G2W_RELEASE_KEY_ALIAS = 'mister-clothing'
Push-Location $PSScriptRoot
try {
    & '.\gradlew.bat' --no-daemon --console=plain :app:testReleaseUnitTest :app:testAssistedUnitTest :app:lintRelease :app:assembleRelease :app:bundleRelease
    if ($LASTEXITCODE -ne 0) { throw 'Production Android verification/build failed' }
    $taskArtifacts = Join-Path $taskRoot 'artifacts\android'
    New-Item -ItemType Directory -Force -Path $taskArtifacts | Out-Null
    $taskApk = Join-Path $taskArtifacts 'mister-clothing-1.0-production.apk'
    $taskBuiltApk = '.\app\build\outputs\apk\release\app-release.apk'
    & (Join-Path $env:ANDROID_HOME 'build-tools\35.0.0\apksigner.bat') verify --verbose --print-certs $taskBuiltApk
    if ($LASTEXITCODE -ne 0) { throw 'Production APK signature verification failed' }
    Copy-Item -LiteralPath $taskBuiltApk -Destination $taskApk -Force
    Copy-Item -LiteralPath '.\app\build\outputs\bundle\release\app-release.aab' -Destination (Join-Path $taskArtifacts 'mister-clothing-1.0-production.aab') -Force
    Get-FileHash -LiteralPath $taskApk -Algorithm SHA256
} finally { Pop-Location }
