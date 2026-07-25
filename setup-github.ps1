# setup-github.ps1
# Run this from C:\ag064\argentum-demo after creating the empty GitHub repo.
# It initializes git, commits, and pushes.
#
# Usage:
#   1. Go to https://github.com/new and create a repo named "argentum-demo"
#      (or whatever you want). Keep it public. Do NOT add README/.gitignore/license.
#   2. cd C:\ag064\argentum-demo
#   3. powershell -ExecutionPolicy Bypass -File setup-github.ps1 -RepoUrl "https://github.com/AG064/argentum-demo.git"
#
# After this, go to Render dashboard and connect the repo.

param(
  [Parameter(Mandatory=$true)][string]$RepoUrl
)

$ErrorActionPreference = 'Stop'

# Make sure we are in the right directory
Set-Location $PSScriptRoot

# Init git if needed
if (-not (Test-Path .git)) {
  git init
  git checkout -b main 2>$null
}

# Add files
git add .

# Commit
$commitMsg = "Initial commit - Argentum no-keys demo dashboard"
git -c user.email="noreply@ag064.eu" -c user.name="AG064" commit -m $commitMsg 2>$null

# Add remote
$existingRemote = git remote get-url origin 2>$null
if (-not $existingRemote) {
  git remote add origin $RepoUrl
} elseif ($existingRemote -ne $RepoUrl) {
  git remote set-url origin $RepoUrl
}

# Push
git push -u origin main

Write-Host ""
Write-Host "Pushed to $RepoUrl" -ForegroundColor Green
Write-Host ""
Write-Host "Next: open Render dashboard and connect this repo as a Blueprint." -ForegroundColor Yellow
