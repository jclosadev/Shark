param([ValidateSet('read','write')][string]$Mode)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Windows.Forms
if ($Mode -eq 'read') {
    $files = @([System.Windows.Forms.Clipboard]::GetFileDropList())
    ConvertTo-Json -InputObject $files -Compress
} else {
    $payload = [Console]::In.ReadToEnd() | ConvertFrom-Json
    $files = New-Object System.Collections.Specialized.StringCollection
    foreach ($file in $payload) { [void]$files.Add([string]$file) }
    [System.Windows.Forms.Clipboard]::SetFileDropList($files)
}
