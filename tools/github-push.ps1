# Media Creator Studio - GitHub push script
# Usage: .\tools\github-push.ps1 -Token <fine-grained PAT>
# NOTE: keep this file ASCII-only to avoid PowerShell encoding issues
param([Parameter(Mandatory=$true)][string]$Token)
$ErrorActionPreference = 'Continue'
$PSNativeCommandUseErrorActionPreference = $false
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$proj = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$env:GCM_INTERACTIVE = 'never'
$env:GH_UPLOAD_TOKEN = $Token

# 1) validate token + ensure repo exists
$check = & node (Join-Path $PSScriptRoot 'github-upload.js') 2>&1
$code = $LASTEXITCODE
Write-Host ($check | Out-String).Trim()
if ($code -eq 1) { Write-Host '==> token invalid or network error, abort'; exit 1 }
if ($code -eq 3) { Write-Host '==> repo not found, create it at github.com/new first'; exit 3 }

# 2) store token into GCM credential store (replaces stale credential)
$cred = "protocol=https`nhost=github.com`nusername=Seven-1557`npassword=$Token`n"
$cred | git credential approve | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host '==> credential store failed (continue anyway)' } else { Write-Host '==> credential saved to Git Credential Manager' }

# 3) configure remote + push with retries (network is unstable)
Push-Location $proj
$ok = $false
try {
  $hasRemote = git remote | Select-String '^origin$'
  if (-not $hasRemote) {
    git remote add origin 'https://github.com/Seven-1557/media-creator-studio.git'
    Write-Host '==> remote origin added'
  } else {
    Write-Host '==> remote origin exists'
  }
  for ($i = 1; $i -le 6; $i++) {
    Write-Host "--- push attempt $i/6 ---"
    git -c http.sslBackend=openssl -c http.version=HTTP/1.1 push -u origin main 2>&1 | Out-Host
    if ($LASTEXITCODE -eq 0) { $ok = $true; break }
    if ($i -lt 6) { Start-Sleep -Seconds 3 }
  }
  if (-not $ok) {
    # remote may have an initial commit (e.g. README) -> non-fast-forward; rebase then retry
    Write-Host '==> normal push failed, try pull --rebase then push again'
    git -c http.sslBackend=openssl -c http.version=HTTP/1.1 pull --rebase origin main 2>&1 | Out-Host
    for ($i = 1; $i -le 4; $i++) {
      git -c http.sslBackend=openssl -c http.version=HTTP/1.1 push -u origin main 2>&1 | Out-Host
      if ($LASTEXITCODE -eq 0) { $ok = $true; break }
      if ($i -lt 4) { Start-Sleep -Seconds 3 }
    }
  }
} finally {
  Pop-Location
}
if ($ok) { Write-Host '==> PUSH OK' } else { Write-Host '==> PUSH FAILED (if 403, grant Contents read/write to media-creator-studio in token settings)' }
exit ($(if ($ok) { 0 } else { 1 }))
