# Publishes Fretwork to GitHub Pages (first time) or sends an update (every time after).
# Run from the app folder:  powershell -ExecutionPolicy Bypass -File tools\publish.ps1
#
# What it does, step by step:
#  1. Makes sure this folder is a Git repository (Git keeps the history of your files).
#  2. Asks for your name/email the first time (Git labels each saved version with them).
#  3. Asks for your GitHub repository address the first time.
#  4. Stamps a new version number into sw.js, so phones know there is an update.
#  5. Saves a snapshot ("commit") and uploads it ("push") to GitHub.
param([string]$RepoUrl)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

function Invoke-Git { & git @args; if ($LASTEXITCODE -ne 0) { throw "git $($args -join ' ') failed" } }

if (-not (Test-Path '.git')) {
  Invoke-Git init -b main | Out-Null
  Write-Output 'Created a new Git repository in this folder.'
}

if (-not (git config user.name)) {
  $name = Read-Host 'Your name (shown on GitHub next to each update)'
  Invoke-Git config user.name $name
}
if (-not (git config user.email)) {
  Write-Output 'Tip: to keep your real email private, use the "noreply" address GitHub shows under Settings > Emails.'
  $email = Read-Host 'Email for Git'
  Invoke-Git config user.email $email
}

$remote = $null
if ((git remote) -contains 'origin') { $remote = git remote get-url origin }
if (-not $remote) {
  if (-not $RepoUrl) { $RepoUrl = Read-Host 'GitHub repository address (e.g. https://github.com/yourname/fretwork.git)' }
  Invoke-Git remote add origin $RepoUrl
  $remote = $RepoUrl
}

# New version stamp so installed apps pick up the change.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$sw = Get-Content 'sw.js' -Raw
$sw = $sw -replace "const VERSION = '[^']*';", "const VERSION = 'fretwork-$stamp';"
[IO.File]::WriteAllText((Resolve-Path 'sw.js'), $sw, (New-Object Text.UTF8Encoding $false))

Invoke-Git add -A
Invoke-Git commit -m "Update Fretwork ($stamp)" | Out-Null
Write-Output 'Uploading to GitHub (a browser window may ask you to sign in the first time)...'
Invoke-Git push -u origin main

if ($remote -match 'github\.com[:/]([^/]+)/([^/.]+)') {
  $site = "https://$($Matches[1].ToLower()).github.io/$($Matches[2])/"
  Write-Output ''
  Write-Output "Done. Your app lives at: $site"
  Write-Output 'GitHub takes a minute or two to publish. Then open the app on your phone with internet on,'
  Write-Output 'and tap "Update now" when it offers the new version.'
}
