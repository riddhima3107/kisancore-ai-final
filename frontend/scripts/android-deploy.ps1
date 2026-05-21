# Build and install KisanCore AI on a connected Android device (USB debugging on).
$ErrorActionPreference = "Stop"

$javaHome = "C:\Users\riddh\Desktop\android\jbr"
if (-not (Test-Path "$javaHome\bin\java.exe")) {
  throw "JAVA_HOME not found at $javaHome. Install Android Studio or set JAVA_HOME."
}

$env:JAVA_HOME = $javaHome
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $root

Write-Host ">> npm install"
npm install

Write-Host ">> npm run build"
npm run build

Write-Host ">> cap sync android"
npx cap sync android

$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
$devices = & $adb devices | Select-String "device$"
if (-not $devices) {
  Write-Warning "No Android device detected. Enable USB debugging and reconnect, then run:"
  Write-Host "  cd android; .\gradlew.bat installDebug"
  exit 1
}

Write-Host ">> gradlew installDebug"
Set-Location android
.\gradlew.bat installDebug --no-daemon

Write-Host ">> Done. Launch 'KisanCore AI' on your phone."
