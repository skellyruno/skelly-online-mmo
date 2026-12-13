param([string]$EngineRoot=$env:UE_ROOT,[string]$Output='')
$ErrorActionPreference='Stop'
$Project=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (!$EngineRoot) {
    $Candidates=@(Get-ChildItem 'C:\Program Files\Epic Games' -Directory -ErrorAction SilentlyContinue | Where-Object {$_.Name -like 'UE_5.*' -and (Test-Path (Join-Path $_.FullName 'Engine\Binaries\Win64\UnrealEditor-Cmd.exe'))})
    if ($Candidates.Count -ne 1) {throw 'Set UE_ROOT to one installed Unreal Engine 5 directory. Install the Epic launcher and C++ toolchain first.'}
    $EngineRoot=$Candidates[0].FullName
}
$EngineRoot=(Resolve-Path $EngineRoot).Path
$Uproject=Join-Path $Project 'SkellyOnline.uproject'
$Build=Join-Path $EngineRoot 'Engine\Build\BatchFiles\Build.bat'
$Editor=Join-Path $EngineRoot 'Engine\Binaries\Win64\UnrealEditor-Cmd.exe'
$Uat=Join-Path $EngineRoot 'Engine\Build\BatchFiles\RunUAT.bat'
foreach($File in @($Build,$Editor,$Uat)) {if (!(Test-Path $File)) {throw "Engine component missing: $File"}}
if (!$Output) {$Output=Join-Path $Project 'build\Win64'}
$Output=[System.IO.Path]::GetFullPath($Output)
if ((Test-Path $Output) -and @(Get-ChildItem $Output -Force).Count -gt 0) {throw "Output directory already contains files; select a new directory: $Output"}
function Invoke-Checked([string]$Executable,[string[]]$Arguments) { & $Executable @Arguments; if ($LASTEXITCODE -ne 0) {throw "Failed ($LASTEXITCODE): $Executable"} }
Invoke-Checked $Build @('SkellyOnlineEditor','Win64','Development',"-Project=$Uproject",'-WaitMutex')
Invoke-Checked $Editor @($Uproject,'-run=pythonscript',"-script=$(Join-Path $PSScriptRoot 'create_native_map.py')",'-unattended','-nullrhi','-nosplash','-log')
if (!(Test-Path (Join-Path $Project 'Content\Maps\Awakening.umap'))) {throw 'Map generation did not produce the required asset'}
Invoke-Checked $Uat @('BuildCookRun',"-project=$Uproject",'-platform=Win64','-clientconfig=Development','-build','-cook','-stage','-pak','-package','-archive',"-archivedirectory=$Output",'-map=/Game/Maps/Awakening','-unattended','-utf8output')
$Exe=Get-ChildItem $Output -Recurse -Filter 'SkellyOnline.exe' | Select-Object -First 1
if (!$Exe) {throw 'Packaging did not produce the expected executable'}
Write-Host "Package generated: $($Exe.FullName). Runtime smoke and visual inspection still required."
