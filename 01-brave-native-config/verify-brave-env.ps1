[CmdletBinding()]
param(
    [switch]$CreateBackup,
    [string]$BackupRoot = (Join-Path $env:LOCALAPPDATA "BraveAuraOS-Backup")
)

$ErrorActionPreference = "Stop"

Write-Host "=== Brave AuraOS Environment Verification (PS $($PSVersionTable.PSVersion)) ===" -ForegroundColor Cyan

$braveCandidates = @(
    (Join-Path $env:LOCALAPPDATA "BraveSoftware\Brave-Browser\Application\brave.exe"),
    (Join-Path $env:ProgramFiles "BraveSoftware\Brave-Browser\Application\brave.exe")
)
if (${env:ProgramFiles(x86)}) {
    $braveCandidates += (Join-Path ${env:ProgramFiles(x86)} "BraveSoftware\Brave-Browser\Application\brave.exe")
}

$braveExe = $null
foreach ($candidate in $braveCandidates) {
    if (Test-Path -LiteralPath $candidate) {
        $braveExe = $candidate
        break
    }
}

if (-not $braveExe) {
    Write-Warning "Brave Browser executable not found in standard paths."
} else {
    $verInfo = (Get-Item -LiteralPath $braveExe).VersionInfo
    Write-Host "Brave Found   : $($verInfo.ProductVersion)" -ForegroundColor Green
    Write-Host "Executable    : $braveExe"
}

$os = Get-CimInstance -ClassName Win32_OperatingSystem
Write-Host "Windows Build : $($os.Caption) (Build $($os.BuildNumber))"

$personalizePath = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Themes\Personalize"
if (Test-Path -LiteralPath $personalizePath) {
    $pers = Get-ItemProperty -LiteralPath $personalizePath
    $themeMode = if ($pers.AppsUseLightTheme -eq 0) { "Dark" } else { "Light" }
    $transparency = if ($pers.EnableTransparency -eq 1) { "Enabled" } else { "Disabled" }
    Write-Host "OS Theme      : $themeMode | Transparency: $transparency"
    if ($pers.EnableTransparency -ne 1) {
        Write-Warning "Windows Transparency Effects are disabled. Turn them on in Settings -> Personalization -> Colors for best Liquid Glass / Mica parity."
    }
}

$running = Get-Process -Name "brave" -ErrorAction SilentlyContinue
if ($running) {
    Write-Host "Brave Running : Yes ($($running.Count) processes)" -ForegroundColor Yellow
} else {
    Write-Host "Brave Running : No (safe state for backup/restore)" -ForegroundColor Green
}

$userData = Join-Path $env:LOCALAPPDATA "BraveSoftware\Brave-Browser\User Data"
$defaultProfile = Join-Path $userData "Default"
$hasPrefs = Test-Path -LiteralPath (Join-Path $defaultProfile "Preferences")
$hasLocalState = Test-Path -LiteralPath (Join-Path $userData "Local State")
$hasSessions = Test-Path -LiteralPath (Join-Path $defaultProfile "Sessions")
Write-Host "Profile Check : Preferences=$hasPrefs | LocalState=$hasLocalState | Sessions(TabGroups)=$hasSessions"

# Verify AuraOS suite directories
$suiteRoot = Split-Path -Parent $PSScriptRoot
$requiredDirs = @(
    "02-brave-themes\aura-obsidian-dark\manifest.json",
    "02-brave-themes\aura-porcelain-light\manifest.json",
    "03-aura-extension\manifest.json",
    "03-aura-extension\newtab.html",
    "03-aura-extension\sidepanel.html",
    "03-aura-extension\background.js"
)
$missing = 0
foreach ($rel in $requiredDirs) {
    $full = Join-Path $suiteRoot $rel
    if (-not (Test-Path -LiteralPath $full)) {
        Write-Warning "Missing deliverable: $rel"
        $missing++
    }
}
if ($missing -eq 0) {
    Write-Host "Suite Files   : All required Layer 2 & Layer 3 files present." -ForegroundColor Green
} else {
    Write-Warning "Suite Files   : $missing required files missing."
}

if ($CreateBackup) {
    if ($running) {
        Write-Warning "Brave is currently running. Backup will copy current on-disk snapshots, but close Brave first for the cleanest snapshot."
    }
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $dest = Join-Path $BackupRoot $stamp
    New-Item -ItemType Directory -Force -Path $dest | Out-Null

    if ($hasPrefs) {
        Copy-Item -LiteralPath (Join-Path $defaultProfile "Preferences") -Destination (Join-Path $dest "Preferences.bak") -Force
    }
    if ($hasLocalState) {
        Copy-Item -LiteralPath (Join-Path $userData "Local State") -Destination (Join-Path $dest "LocalState.bak") -Force
    }

    $meta = [ordered]@{
        createdAt = (Get-Date).ToString("o")
        braveVersion = if ($braveExe) { (Get-Item -LiteralPath $braveExe).VersionInfo.ProductVersion } else { "unknown" }
        backupPath = $dest
        note = "Non-destructive backup of Preferences and Local State only. Tab Group session files, cookies, and passwords are never altered."
    }
    $metaJson = $meta | ConvertTo-Json -Depth 3
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText((Join-Path $dest "backup-meta.json"), $metaJson, $utf8NoBom)

    Write-Host "Backup Saved  : $dest" -ForegroundColor Green
} else {
    Write-Host "Tip           : Re-run with -CreateBackup to snapshot Preferences & Local State before changing Brave settings."
}
