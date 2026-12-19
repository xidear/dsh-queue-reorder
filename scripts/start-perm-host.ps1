param(
  [int]$Port = 60391,
  [string]$Profile = 'headsubmit',
  [string]$DshHome = (Join-Path $PSScriptRoot '..\.testhome-perm\.dsh'),
  [string]$OutDir = (Join-Path $PSScriptRoot '..\.test-perm')
)
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$homePath = [System.IO.Path]::GetFullPath($DshHome)
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
$out = Join-Path $OutDir 'host.out.log'
$err = Join-Path $OutDir 'host.err.log'
Remove-Item -LiteralPath $out,$err -Force -ErrorAction SilentlyContinue
$bin = Join-Path $env:DSH_INSTALL_DIR 'lib\bin.js'
$previousHome = $env:DSH_HOME
$previousElectron = $env:ELECTRON_RUN_AS_NODE
$env:DSH_HOME = $homePath
$env:ELECTRON_RUN_AS_NODE = '1'
try {
  $arguments = '"' + $bin + '" --profile ' + $Profile + ' --no-open --host 127.0.0.1 --port ' + [string]$Port
  $process = Start-Process -FilePath $env:DSH_NODE_EXECUTABLE -ArgumentList $arguments -WorkingDirectory $root -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
} finally {
  $env:DSH_HOME = $previousHome
  $env:ELECTRON_RUN_AS_NODE = $previousElectron
}
Write-Output "pid=$($process.Id)"
$deadline = (Get-Date).AddSeconds(50)
$url = $null
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 300
  if (Test-Path -LiteralPath $out) {
    $line = Select-String -LiteralPath $out -Pattern 'dsh web: (http\S+)' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($line) { $url = $line.Matches[0].Groups[1].Value; break }
  }
  if ($process.HasExited) { break }
}
if ($url) { Write-Output $url; exit 0 }
Write-Output 'URL NOT FOUND'
if (Test-Path -LiteralPath $out) { Get-Content -LiteralPath $out -Tail 40 }
if (Test-Path -LiteralPath $err) { Get-Content -LiteralPath $err -Tail 60 }
exit 1
