# First look at a Windows PC that has no Node yet. Reads and prints; installs and changes nothing.
#
#   powershell -NoProfile -ExecutionPolicy RemoteSigned -File first-step.ps1 [-Json]
#
# Works in Windows PowerShell 5.1, which reads a script without a byte order mark in the old
# Windows code page. So this file stays plain ASCII.
# Collects no computer name, user name, serial number or path. What cannot be read stays empty.
param([switch]$Json)

$ErrorActionPreference = 'SilentlyContinue'

function ConvertTo-Ascii([string]$Text) {
    ($Text -replace '[^\x20-\x7E]', '?').Trim()
}

function ConvertTo-GB($Bytes) {
    if ($Bytes) { [math]::Round($Bytes / 1GB, 1) } else { $null }
}

# AdapterRAM of Win32_VideoController is a 32-bit number and ends at 4 GB. The driver keeps the
# real size as a 64-bit number in the registry, next to entries of cards that are long gone.
$control = 'HKLM:\SYSTEM\CurrentControlSet\Control'
$drivers = @(Get-ItemProperty "$control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*")
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object {
    $name = $_.Name
    $size = $drivers | Where-Object { $_.DriverDesc -eq $name } |
        ForEach-Object { $_.'HardwareInformation.qwMemorySize' } |
        Where-Object { $_ -is [long] -or $_ -is [uint64] } |
        Sort-Object -Descending | Select-Object -First 1
    [pscustomobject]@{ name = ConvertTo-Ascii $name; vramGB = ConvertTo-GB $size }
})

$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$memory = Get-CimInstance Win32_PhysicalMemory | Measure-Object -Property Capacity -Sum
$system = Get-CimInstance Win32_OperatingSystem
$fileSystem = Get-ItemProperty "$control\FileSystem"

# Windows calls most external USB drives fixed ones. The disk below a drive letter tells.
$physical = @(Get-PhysicalDisk)
function Get-DiskBelow([string]$Drive) {
    $number = (Get-Partition -DriveLetter $Drive.TrimEnd(':')).DiskNumber
    if ($null -ne $number) {
        $physical | Where-Object { $_.DeviceId -eq "$number" } | Select-Object -First 1
    }
}

$machine = [pscustomobject]@{
    system = 'windows'
    systemVersion = ConvertTo-Ascii "$($system.Caption) build $($system.BuildNumber)"
    cpu = [pscustomobject]@{
        name = ConvertTo-Ascii $cpu.Name
        cores = $cpu.NumberOfCores
        threads = $cpu.NumberOfLogicalProcessors
    }
    ramGB = ConvertTo-GB $memory.Sum
    gpus = $gpus
    drives = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
        $disk = Get-DiskBelow $_.DeviceID
        [pscustomobject]@{
            name = $_.DeviceID
            system = ($_.DeviceID -eq $env:SystemDrive)
            bus = "$($disk.BusType)"
            media = "$($disk.MediaType)"
            fileSystem = $_.FileSystem
            sizeGB = ConvertTo-GB $_.Size
            freeGB = ConvertTo-GB $_.FreeSpace
        }
    })
    disks = @($physical | ForEach-Object { "$($_.MediaType) $($_.BusType)" })
    longPaths = ($fileSystem.LongPathsEnabled -eq 1)
}

if ($Json) {
    ConvertTo-Json $machine -Depth 4 -Compress
    return
}

"system    $($machine.systemVersion)"
"processor $($machine.cpu.name), $($machine.cpu.cores) cores"
"memory    $($machine.ramGB) GB"
foreach ($gpu in $machine.gpus) {
    $vram = if ($gpu.vramGB) { "$($gpu.vramGB) GB" } else { 'memory not readable' }
    "graphics  $($gpu.name), $vram"
}
foreach ($drive in $machine.drives) {
    $kind = "$($drive.fileSystem) $($drive.bus)"
    "drive     $($drive.name) $($drive.freeGB) of $($drive.sizeGB) GB free, $kind"
}
"disks     $($machine.disks -join ', ')"
foreach ($name in 'winget', 'git', 'node', 'claude', 'pwsh') {
    $found = Get-Command $name -CommandType Application | Select-Object -First 1
    $state = if ($found) { 'found' } else { 'not found from this terminal' }
    "program   $name $state"
}
'Nothing was installed or changed.'
