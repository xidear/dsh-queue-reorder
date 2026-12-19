param(
  [Parameter(Mandatory = $true)][string]$ScriptPath,
  [string[]]$ScriptArgs = @()
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$start = [System.Diagnostics.ProcessStartInfo]::new($env:DSH_NODE_EXECUTABLE)
foreach ($argument in @('-e', "import(require('node:url').pathToFileURL(process.argv[1]).href).catch(error => { console.error(error); process.exit(1) })", '--', $ScriptPath) + $ScriptArgs) {
  $start.ArgumentList.Add([string]$argument)
}
if ($env:DSH_NODE_EXECUTABLE) {
  $start.Environment['ELECTRON_RUN_AS_NODE'] = '1'
}
$start.UseShellExecute = $false
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
$start.StandardOutputEncoding = [System.Text.Encoding]::UTF8
$start.StandardErrorEncoding = [System.Text.Encoding]::UTF8
$process = [System.Diagnostics.Process]::Start($start)
$stderr = $process.StandardError.ReadToEndAsync()
$stdout = $process.StandardOutput.ReadToEnd()
$process.WaitForExit()
[Console]::Out.Write($stdout)
[Console]::Error.Write($stderr.Result)
exit $process.ExitCode
