[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$BackupRoot = (Join-Path $env:LOCALAPPDATA "BraveAuraOS-Backup"),
    [string]$SnapshotName = "",
    [switch]$RestoreFlagsOnly
)

$ErrorActionPreference = "Stop"

Write-Host "=== Brave AuraOS Safe Rollback (PS $($PSVersionTable.PSVersion)) ===" -ForegroundColor Cyan

$running = Get-Process -Name "brave" -ErrorAction SilentlyContinue
if ($running) {
    Write-Error "Close Brave Browser completely before restoring Preferences or Local State so active Tab Groups and sessions are not overwritten."
    exit 1
}

if (-not (Test-Path -LiteralPath $BackupRoot)) {
    Write-Warning "No backup directory found at: $BackupRoot"
    Write-Host "To uninstall AuraOS manually: open brave://extensions, remove 'AuraOS for Brave' and any Aura Theme, then click 'Reset to default' under brave://settings/appearance -> Theme."
    exit 0
}

$targetDir = $null
if ($SnapshotName) {
    $candidate = Join-Path $BackupRoot $SnapshotName
    if (Test-Path -LiteralPath $candidate) {
        $targetDir = $candidate
    } else {
        Write-Error "Snapshot '$SnapshotName' not found under $BackupRoot"
        exit 1
    }
} else {
    $latest = Get-ChildItem -LiteralPath $BackupRoot -Directory | Sort-Object Name -Descending | Select-Object -First 1
    if ($latest) {
        $targetDir = $latest.FullName
    }
}

if (-not $targetDir) {
    Write-Warning "No snapshots found inside $BackupRoot."
    exit 0
}

$userData = Join-Path $env:LOCALAPPDATA "BraveSoftware\Brave-Browser\User Data"
$defaultProfile = Join-Path $userData "Default"
$localBak = Join-Path $targetDir "LocalState.bak"
$prefsBak = Join-Path $targetDir "Preferences.bak"

Write-Host "Selected Snapshot: $targetDir" -ForegroundColor Yellow

if (Test-Path -LiteralPath $localBak) {
    if ($PSCmdlet.ShouldProcess((Join-Path $userData "Local State"), "Restore Local State snapshot")) {
        Copy-Item -LiteralPath $localBak -Destination (Join-Path $userData "Local State") -Force
        Write-Host "Restored Local State (flags reset to pre-AuraOS snapshot)." -ForegroundColor Green
    }
}

if (-not $RestoreFlagsOnly -and (Test-Path -LiteralPath $prefsBak)) {
    if ($PSCmdlet.ShouldProcess((Join-Path $defaultProfile "Preferences"), "Restore Preferences snapshot")) {
        Copy-Item -LiteralPath $prefsBak -Destination (Join-Path $defaultProfile "Preferences") -Force
        Write-Host "Restored Preferences snapshot (Tab Groups session files untouched)." -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "Final manual step inside Brave (preserves Secure Preferences HMAC integrity):" -ForegroundColor Cyan
Write-Host "1. Open brave://extensions and click Remove on 'AuraOS for Brave' + Aura theme."
Write-Host "2. Open brave://settings/appearance -> Theme -> Reset to default if needed."
Write-Host "3. Your Sessions/Tabs and native Tab Groups were never deleted or modified."
