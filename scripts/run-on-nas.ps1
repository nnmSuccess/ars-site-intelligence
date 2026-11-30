param([ValidateSet('dev','build','test','browser','vendor-alpr','deploy')][string]$Task='dev')
$ErrorActionPreference='Stop'
$project=Split-Path $PSScriptRoot -Parent
$bridge=([System.Uri](Join-Path $PSScriptRoot 'nas-dependencies.mjs')).AbsoluteUri
$taskOriginalNodeOptions=$env:NODE_OPTIONS
$env:NODE_OPTIONS=($taskOriginalNodeOptions+" --import=$bridge").Trim()
if (-not $env:DB_PATH) { $env:DB_PATH=Join-Path $env:USERPROFILE '.cache\ars-site-intelligence\local.sqlite' }
Push-Location -LiteralPath $project
try {
  switch ($Task) {
    'dev' { node server.mjs }
    'build' { node scripts/build.mjs }
    'test' { node scripts/build.mjs; if ($LASTEXITCODE -eq 0) { node --test test/*.test.mjs } }
    'browser' { node scripts/test-e2e.mjs }
    'vendor-alpr' { node scripts/vendor-alpr.mjs }
    'deploy' { node scripts/deploy.mjs }
  }
  exit $LASTEXITCODE
} finally { Pop-Location; $env:NODE_OPTIONS=$taskOriginalNodeOptions }
