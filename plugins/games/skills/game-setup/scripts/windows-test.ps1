# Tries the game skills on a Windows PC and writes one text file with the result to the desktop.
#
#   powershell -NoProfile -ExecutionPolicy RemoteSigned -File windows-test.ps1 [-Godot <program>]
#
# Installs nothing, changes no setting and replaces no file. Without Node it writes what Windows
# itself can tell. Exit codes: 0 all passed, 1 something failed, 2 not everything could run.
# Works in Windows PowerShell 5.1, so this file stays plain ASCII.
param([string]$Godot = '')

$stamp = Get-Date -Format 'yyyy-MM-dd-HHmmss'
$folder = [Environment]::GetFolderPath('Desktop')
if (-not $folder) { $folder = (Get-Location).Path }
$result = Join-Path $folder "game-skills-test-$stamp.txt"
$code = 2

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue |
    Select-Object -First 1
if ($node) {
    $arguments = @((Join-Path $PSScriptRoot 'windows-test.mjs'), $result)
    if ($Godot) { $arguments += @('--godot', $Godot) }
    & $node.Source $arguments
    $code = $LASTEXITCODE
}

# Without Node, or when the test broke off, there is no file yet.
if (-not (Test-Path -LiteralPath $result)) {
    $code = 2
    $look = & (Join-Path $PSScriptRoot 'first-step.ps1')
    $lines = @(
        'NOT RUN  Windows test of the game skills',
        'The test did not finish. Mostly Node is missing or older than version 22.',
        'Give this file to Claude, with the text from the window, and ask for help.',
        '',
        'What Windows says about this PC:'
    ) + $look
    Set-Content -LiteralPath $result -Value $lines -Encoding UTF8
}

''
if (Test-Path -LiteralPath $result) {
    "Done. The result is in this file: $result"
} else {
    'No result file could be written. Copy the text in this window and give it to Claude.'
}
exit $code
