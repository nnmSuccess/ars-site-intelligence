param([string]$Pnpm='pnpm')
$ErrorActionPreference='Stop'
$project=Split-Path $PSScriptRoot -Parent
$cache=Join-Path $env:USERPROFILE '.cache\ars-site-intelligence\dependencies'
if (-not (Get-Command $Pnpm -ErrorAction SilentlyContinue)) { throw 'Install pnpm 11.25.0, or pass its full command path with -Pnpm.' }
New-Item -ItemType Directory -Path $cache -Force | Out-Null
foreach ($name in @('package.json','pnpm-lock.yaml','pnpm-workspace.yaml')) { Copy-Item -LiteralPath (Join-Path $project $name) -Destination (Join-Path $cache $name) -Force }
$originalOptions=$env:NODE_OPTIONS
$env:NODE_OPTIONS=''
Push-Location -LiteralPath $cache
try {
  & $Pnpm install --frozen-lockfile --node-linker=hoisted --ignore-scripts=false --reporter=append-only
  if ($LASTEXITCODE -ne 0) { throw 'Locked dependency installation failed.' }
  Write-Output "Installed dependencies in $cache. Source remains in $project."
} finally { Pop-Location; $env:NODE_OPTIONS=$originalOptions }
