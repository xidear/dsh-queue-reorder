param(
  [Parameter(Mandatory = $true)][int]$ProcessId,
  [int]$WaitSeconds = 20
)

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class DshConsoleSignal {
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool FreeConsole();
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint dwProcessId);
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool GenerateConsoleCtrlEvent(uint dwCtrlEvent, uint dwProcessGroupId);
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
}
'@

[DshConsoleSignal]::FreeConsole() | Out-Null
$attached = [DshConsoleSignal]::AttachConsole([uint32]$ProcessId)
if (-not $attached) {
  Write-Output "ATTACH_FAILED error=$([System.Runtime.InteropServices.Marshal]::GetLastWin32Error())"
  exit 1
}
[DshConsoleSignal]::SetConsoleCtrlHandler([IntPtr]::Zero, $true) | Out-Null
$sent = [DshConsoleSignal]::GenerateConsoleCtrlEvent(0, 0)
Write-Output "CTRL_C_SENT=$sent error=$([System.Runtime.InteropServices.Marshal]::GetLastWin32Error())"
Start-Sleep -Milliseconds 300
[DshConsoleSignal]::FreeConsole() | Out-Null
$deadline = (Get-Date).AddSeconds($WaitSeconds)
while ((Get-Date) -lt $deadline) {
  if (-not (Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)) {
    Write-Output 'EXITED=true'
    exit 0
  }
  Start-Sleep -Milliseconds 300
}
$still = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
Write-Output "EXITED=false pid=$ProcessId"
exit 2
