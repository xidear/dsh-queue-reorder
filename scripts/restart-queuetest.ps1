param([int]$Port = 60357, [string]$Profile = 'queuetest', [string]$DshHome = '', [switch]$TraceCancel)
$ErrorActionPreference = 'Stop'
$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
  Stop-Process -Id $conn.OwningProcess -Force
  Start-Sleep -Milliseconds 600
}
$artifacts = Join-Path $PSScriptRoot '..\.test-artifacts'
New-Item -ItemType Directory -Path $artifacts -Force | Out-Null
$out = Join-Path $artifacts "$Profile.out.log"
$err = Join-Path $artifacts "$Profile.err.log"
Remove-Item -LiteralPath $out,$err -Force -ErrorAction SilentlyContinue
$node = (Get-Command node).Source
$bin = Join-Path (Split-Path (Get-Command dsh).Source -Parent) 'node_modules\@deepseek-ai\dsh\lib\bin.js'
$previousHome = $env:DSH_HOME
if ($DshHome -ne '') { $env:DSH_HOME = $DshHome }
$previousTrace = $env:DSH_QUEUE_REORDER_TRACE
if ($TraceCancel) { $env:DSH_QUEUE_REORDER_TRACE = '1' }
try {
  $process = Start-Process -FilePath $node -ArgumentList @($bin, '--profile', $Profile, '--no-open', '--host', '127.0.0.1', '--port', [string]$Port) -WorkingDirectory (Split-Path $PSScriptRoot -Parent) -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
} finally {
  $env:DSH_HOME = $previousHome
  $env:DSH_QUEUE_REORDER_TRACE = $previousTrace
}
Write-Output "pid=$($process.Id)"
$deadline = (Get-Date).AddSeconds(25)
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
if (Test-Path -LiteralPath $out) { Get-Content -LiteralPath $out -Tail 20 }
if (Test-Path -LiteralPath $err) { Get-Content -LiteralPath $err -Tail 20 }
exit 1
