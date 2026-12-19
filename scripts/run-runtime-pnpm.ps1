param(
  [Parameter(Mandatory = $true)][string[]]$PnpmArgs,
  [int]$TimeoutSeconds = 30,
  [string]$WorkingDirectory = $env:DSH_PROFILE_DIR
)

$ErrorActionPreference = 'Stop'
$mjs = Join-Path $env:DSH_INSTALL_DIR '..\..\..\..\..\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
$mjs = [System.IO.Path]::GetFullPath($mjs)
$start = [System.Diagnostics.ProcessStartInfo]::new($env:DSH_NODE_EXECUTABLE)
foreach ($argument in @('--expose-internals', $mjs) + $PnpmArgs) {
  $start.ArgumentList.Add([string]$argument)
}
$start.WorkingDirectory = $WorkingDirectory
$start.Environment['ELECTRON_RUN_AS_NODE'] = '1'
$start.UseShellExecute = $false
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
$start.RedirectStandardInput = $true
$start.CreateNoWindow = $true
$start.StandardOutputEncoding = [System.Text.Encoding]::UTF8
$start.StandardErrorEncoding = [System.Text.Encoding]::UTF8
$process = [System.Diagnostics.Process]::Start($start)
$process.StandardInput.Close()
$stdout = $process.StandardOutput.ReadToEndAsync()
$stderr = $process.StandardError.ReadToEndAsync()
$clock = [System.Diagnostics.Stopwatch]::StartNew()
if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
  Write-Output "TIMED_OUT after $($clock.ElapsedMilliseconds)ms pid=$($process.Id)"
  Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq $process.Id } | Select-Object ProcessId,Name,CommandLine | Format-List
  try { $process.Kill($true) } catch { Write-Output "KILL_ERROR=$($_.Exception.Message)" }
  $process.WaitForExit(5000) | Out-Null
} else {
  Write-Output "EXITED code=$($process.ExitCode) ms=$($clock.ElapsedMilliseconds)"
}
Write-Output '--- STDOUT'
[Console]::Out.Write($stdout.GetAwaiter().GetResult())
Write-Output '--- STDERR'
[Console]::Error.Write($stderr.GetAwaiter().GetResult())
