param(
  [int]$Port = 60357,
  [string]$Profile = 'queuetest',
  [string]$DshHome = (Join-Path $PSScriptRoot '..\.testhome-scope\.dsh')
)
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$homePath = [System.IO.Path]::GetFullPath($DshHome)
$artifacts = Join-Path $root '.test-scope'
New-Item -ItemType Directory -Path $artifacts -Force | Out-Null
$out = Join-Path $artifacts 'host.out.log'
$err = Join-Path $artifacts 'host.err.log'
Remove-Item -LiteralPath $out,$err -Force -ErrorAction SilentlyContinue
$node = (Get-Command node).Source
$bin = Join-Path (Split-Path (Get-Command dsh).Source -Parent) 'node_modules\@deepseek-ai\dsh\lib\bin.js'
if (-not (Test-Path -LiteralPath $bin)) { throw "DSH CLI entry not found: $bin" }
$previousHome = $env:DSH_HOME
$env:DSH_HOME = $homePath
try {
  $process = Start-Process -FilePath $node -ArgumentList @($bin, '--profile', $Profile, '--no-open', '--host', '127.0.0.1', '--port', [string]$Port) -WorkingDirectory $root -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
} finally {
  $env:DSH_HOME = $previousHome
}
Write-Output "pid=$($process.Id)"
$deadline = (Get-Date).AddSeconds(40)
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
if (Test-Path -LiteralPath $out) { Get-Content -LiteralPath $out -Tail 30 }
if (Test-Path -LiteralPath $err) { Get-Content -LiteralPath $err -Tail 30 }
exit 1
