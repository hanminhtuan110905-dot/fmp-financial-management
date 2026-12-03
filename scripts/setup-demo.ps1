$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
npm.cmd run setup:demo
exit $LASTEXITCODE
