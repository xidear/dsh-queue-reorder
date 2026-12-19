param(
  [string]$Source = 'C:\Users\admin\.dsh',
  [string]$Target = (Join-Path $PSScriptRoot '..\.testhome-scope\.dsh')
)
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$resolved = [System.IO.Path]::GetFullPath($Target)
$relative = [System.IO.Path]::GetRelativePath($root, $resolved)
$separator = [System.IO.Path]::DirectorySeparatorChar
if ([string]::IsNullOrEmpty($relative) -or $relative -eq '.' -or
  $relative -eq '..' -or $relative.StartsWith("..$separator") -or
  [System.IO.Path]::IsPathRooted($relative)) {
  throw "Test home must stay inside the workspace: $resolved"
}
if (Test-Path -LiteralPath $resolved) {
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
New-Item -ItemType Directory -Path (Join-Path $resolved 'profiles') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $resolved 'sessions') -Force | Out-Null

$profileSource = Join-Path $Source 'profiles\queuetest'
$profileTarget = Join-Path $resolved 'profiles\queuetest'
robocopy $profileSource $profileTarget /E /XJ /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -ge 8) { throw "robocopy profile failed: $LASTEXITCODE" }
New-Item -ItemType Junction -Path (Join-Path $profileTarget 'node_modules\dsh-queue-reorder') -Target $root | Out-Null

foreach ($name in @('--D-works-make-my-dsh-better--', '--D-works-open-code-review--')) {
  robocopy (Join-Path $Source "sessions\$name") (Join-Path $resolved "sessions\$name") /E /NFL /NDL /NJH /NJS /NP
  if ($LASTEXITCODE -ge 8) { throw "robocopy sessions $name failed: $LASTEXITCODE" }
}

robocopy (Join-Path $Source 'storages') (Join-Path $resolved 'storages') /E /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -ge 8) { throw "robocopy storages failed: $LASTEXITCODE" }

foreach ($file in @('settings.yaml', '.credentials.yaml', '.env', '.anonymous-user-id')) {
  $from = Join-Path $Source $file
  if (Test-Path -LiteralPath $from) { Copy-Item -LiteralPath $from -Destination (Join-Path $resolved $file) -Force }
}

Write-Output "Prepared $resolved"
