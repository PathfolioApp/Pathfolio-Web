<#
.SYNOPSIS
    Increments the Android app version, builds a signed release APK locally,
    verifies it, and publishes it to GitHub Releases (preserving old releases).

.EXAMPLE
    .\mobile\scripts\release-android.ps1
    # Bumps patch version (e.g. 1.0.3+4 -> 1.0.4+5), tests, builds, commits, and publishes.

.EXAMPLE
    .\mobile\scripts\release-android.ps1 -Bump minor -DryRun
    # Bumps minor version, tests, builds, and verifies without committing or publishing.

.EXAMPLE
    .\mobile\scripts\release-android.ps1 -Version 1.1.0 -BuildNumber 10
    # Uses explicit version name and build number.
#>
[CmdletBinding()]
param(
    [ValidateSet('patch', 'minor', 'major')]
    [string]$Bump = 'patch',
    [string]$Version,
    [int]$BuildNumber,
    [string]$ApiUrl = 'https://pathfolio.potenfyr.in',
    [switch]$SkipTests,
    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$mobileDir = Join-Path $repoRoot 'mobile'
$pubspecPath = Join-Path $mobileDir 'pubspec.yaml'
$localPropsPath = Join-Path $mobileDir 'android\local.properties'
$keyPropsPath = Join-Path $mobileDir 'android\key.properties'

function Require-Command($name) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        throw "Required command '$name' was not found in PATH."
    }
}

# Configure local JDK / Android SDK / Flutter if installed in standard project/system paths
if (-not $env:JAVA_HOME) {
    $jdk = Get-ChildItem 'C:\Program Files\Eclipse Adoptium\jdk-17*' -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
}
if (-not $env:ANDROID_HOME -and (Test-Path (Join-Path $repoRoot 'tmp\android-sdk'))) {
    $env:ANDROID_HOME = Join-Path $repoRoot 'tmp\android-sdk'
}
$localFlutterBin = Join-Path $repoRoot 'tmp\flutter-sdk\bin'
$pathParts = @()
if ($env:JAVA_HOME) { $pathParts += (Join-Path $env:JAVA_HOME 'bin') }
if (Test-Path $localFlutterBin) { $pathParts += $localFlutterBin }
$env:Path = ($pathParts + $env:Path) -join ';'

Require-Command 'flutter'
Require-Command 'git'
Require-Command 'gh'

# Load signing configuration from env vars or mobile/android/key.properties
if (-not $env:PATHFOLIO_KEYSTORE) {
    if (-not (Test-Path $keyPropsPath)) {
        throw "Missing signing config. Set PATHFOLIO_KEYSTORE* env vars or create $keyPropsPath."
    }
    $props = @{}
    Get-Content $keyPropsPath | ForEach-Object {
        if ($_ -match '^\s*([^#=]+?)\s*=\s*(.+?)\s*$') {
            $props[$matches[1]] = $matches[2]
        }
    }
    $env:PATHFOLIO_KEYSTORE = $props['storeFile'] -replace '\\\\', '\'
    $env:PATHFOLIO_KEYSTORE_PASSWORD = $props['storePassword']
    $env:PATHFOLIO_KEY_ALIAS = $props['keyAlias']
    $env:PATHFOLIO_KEY_PASSWORD = $props['keyPassword']
}
$env:PATHFOLIO_RELEASE = 'true'

if (-not (Test-Path $env:PATHFOLIO_KEYSTORE)) {
    throw "Release keystore not found at: $env:PATHFOLIO_KEYSTORE"
}

# Read current version from pubspec.yaml
$pubspecContent = Get-Content $pubspecPath -Raw
if ($pubspecContent -notmatch '(?m)^version:\s*(\d+)\.(\d+)\.(\d+)\+(\d+)\s*$') {
    throw "Could not parse 'version: X.Y.Z+N' from $pubspecPath"
}
$curMajor = [int]$matches[1]
$curMinor = [int]$matches[2]
$curPatch = [int]$matches[3]
$curBuild = [int]$matches[4]

if ($Version) {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') {
        throw "Version must match X.Y.Z (got '$Version')"
    }
    $newVersion = $Version
} else {
    switch ($Bump) {
        'major' { $newVersion = "$($curMajor + 1).0.0" }
        'minor' { $newVersion = "$curMajor.$($curMinor + 1).0" }
        'patch' { $newVersion = "$curMajor.$curMinor.$($curPatch + 1)" }
    }
}

$newBuild = if ($BuildNumber -gt 0) { $BuildNumber } else { $curBuild + 1 }
if ($newBuild -le $curBuild) {
    throw "New build number ($newBuild) must be greater than current build number ($curBuild)."
}

Write-Host "Releasing Pathfolio Android $newVersion (build $newBuild) [previous: $curMajor.$curMinor.$curPatch+$curBuild]" -ForegroundColor Cyan

# Update pubspec.yaml
$updatedPubspec = $pubspecContent -replace '(?m)^version:\s*\d+\.\d+\.\d+\+\d+', "version: $newVersion+$newBuild"
Set-Content -Path $pubspecPath -Value $updatedPubspec -NoNewline

# Update local.properties if present
if (Test-Path $localPropsPath) {
    $localProps = Get-Content $localPropsPath -Raw
    $localProps = $localProps -replace '(?m)^flutter\.versionName=.*$', "flutter.versionName=$newVersion"
    $localProps = $localProps -replace '(?m)^flutter\.versionCode=.*$', "flutter.versionCode=$newBuild"
    Set-Content -Path $localPropsPath -Value $localProps -NoNewline
}

Push-Location $mobileDir
try {
    if (-not $SkipTests) {
        Write-Host 'Running flutter analyze and flutter test...' -ForegroundColor Yellow
        flutter analyze
        if ($LASTEXITCODE -ne 0) { throw 'flutter analyze failed.' }
        flutter test
        if ($LASTEXITCODE -ne 0) { throw 'flutter test failed.' }
    }

    Write-Host "Building signed release APK for $newVersion ($newBuild)..." -ForegroundColor Yellow
    flutter build apk --release --no-pub `
        --build-name="$newVersion" `
        --build-number="$newBuild" `
        --dart-define="PATHFOLIO_API_URL=$ApiUrl" `
        --dart-define="PATHFOLIO_BUILD=$newBuild"
    if ($LASTEXITCODE -ne 0) { throw 'flutter build apk failed.' }
} finally {
    Pop-Location
}

$releaseDir = Join-Path $mobileDir "release\$newVersion"
New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
$builtApk = Join-Path $mobileDir 'build\app\outputs\flutter-apk\app-release.apk'
$outApk = Join-Path $releaseDir 'Pathfolio.apk'
$outSums = Join-Path $releaseDir 'SHA256SUMS'

Copy-Item $builtApk $outApk -Force

$apksigner = Join-Path $env:ANDROID_HOME 'build-tools\36.0.0\apksigner.bat'
if (-not (Test-Path $apksigner)) {
    $apksigner = Get-ChildItem (Join-Path $env:ANDROID_HOME 'build-tools\*\apksigner.bat') |
        Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $apksigner) { throw 'apksigner.bat not found in ANDROID_HOME.' }

& $apksigner verify --print-certs $outApk
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }

$hash = (Get-FileHash $outApk -Algorithm SHA256).Hash.ToLower()
"$hash  Pathfolio.apk" | Set-Content -Path $outSums -NoNewline
Write-Host "Verified APK: $outApk (SHA256: $hash)" -ForegroundColor Green

if ($DryRun) {
    Write-Host 'DryRun enabled: skipping git commit/push and GitHub release upload.' -ForegroundColor Yellow
    exit 0
}

Push-Location $repoRoot
try {
    git add 'mobile/pubspec.yaml'
    git commit -m "chore(mobile): release Android $newVersion+$newBuild"
    if ($LASTEXITCODE -ne 0) { throw 'git commit failed.' }
    git push origin HEAD
    if ($LASTEXITCODE -ne 0) { throw 'git push failed.' }

    $commit = (git rev-parse HEAD).Trim()
    $notes = "Pathfolio Android $newVersion (build $newBuild), source commit $commit.`n`n**Package:** in.potenfyr.pathfolio`n**Checksum:** SHA256SUMS"
    $versionTag = "alpha-$newVersion"
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    gh release view $versionTag *> $null
    $exists = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $prevPref
    if ($exists) {
        gh release upload $versionTag $outApk $outSums --clobber
        if ($LASTEXITCODE -ne 0) { throw "Failed to upload assets to $versionTag release." }
        gh release edit $versionTag --title "Pathfolio Android $newVersion (Alpha)" --notes $notes --prerelease
    } else {
        gh release create $versionTag $outApk $outSums --target $commit --title "Pathfolio Android $newVersion (Alpha)" --notes $notes --prerelease
    }
    if ($LASTEXITCODE -ne 0) { throw "Failed to publish $versionTag release." }

    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    gh release view android-latest *> $null
    $latestExists = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $prevPref
    if ($latestExists) {
        gh release upload android-latest $outApk $outSums --clobber
        if ($LASTEXITCODE -ne 0) { throw 'Failed to upload assets to android-latest release.' }
        gh release edit android-latest --title "Pathfolio Android $newVersion (Alpha)" --notes $notes --prerelease
    } else {
        gh release create android-latest $outApk $outSums --target $commit --title "Pathfolio Android $newVersion (Alpha)" --notes $notes --prerelease --latest=false
    }
    if ($LASTEXITCODE -ne 0) { throw 'Failed to update android-latest release.' }
} finally {
    Pop-Location
}

Write-Host "Published Pathfolio Android $newVersion (build $newBuild) to $versionTag and android-latest." -ForegroundColor Green
