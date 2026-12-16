param([string]$EngineRoot=$env:UE_ROOT,[string]$Output='',[switch]$IncludeRigCandidate,[string]$CandidatePack='')
$ErrorActionPreference='Stop'
$Project=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (!$EngineRoot) {
    $Candidates=@(Get-ChildItem 'C:\Program Files\Epic Games' -Directory -ErrorAction SilentlyContinue | Where-Object {$_.Name -like 'UE_5.*' -and (Test-Path (Join-Path $_.FullName 'Engine\Binaries\Win64\UnrealEditor-Cmd.exe'))})
    if ($Candidates.Count -ne 1) {throw 'Set UE_ROOT to one installed Unreal Engine 5 directory. Install the Epic launcher and C++ toolchain first.'}
    $EngineRoot=$Candidates[0].FullName
}
$EngineRoot=(Resolve-Path $EngineRoot).Path
$EngineVersion=Get-Content (Join-Path $EngineRoot 'Engine\Build\Build.version') -Raw | ConvertFrom-Json
if ($EngineVersion.MajorVersion -ne 5 -or $EngineVersion.MinorVersion -lt 5) {throw 'This development target requires Unreal Engine 5.5 or newer within UE5. Validate the exact installed version.'}
Write-Host "Unreal version $($EngineVersion.MajorVersion).$($EngineVersion.MinorVersion).$($EngineVersion.PatchVersion)"
$VsWhere=Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (!(Test-Path $VsWhere)) {throw 'Visual Studio Installer / vswhere not found. Install the Visual Studio C++ toolchain and Windows SDK.'}
$CompilerPath=& $VsWhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$CompilerPath) {throw 'No Visual Studio installation with the x64 C++ compiler found.'}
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
$ImportDir=Join-Path $Project 'build\native-import'
New-Item -ItemType Directory -Force -Path $ImportDir | Out-Null
$ImportLog=Join-Path $ImportDir ('import-'+[guid]::NewGuid().ToString()+'.log')
Invoke-Checked $Editor @($Uproject,'-run=pythonscript',"-script=$(Join-Path $PSScriptRoot 'create_native_map.py')",'-unattended','-nullrhi','-nosplash',"-abslog=$ImportLog")
foreach($Marker in @('SKELLY_NATIVE_MAP_READY','SKELLY_SCORE_ASSETS_READY','SKELLY_GEOMETRY_ASSETS_READY')) {if (!(Test-Path $ImportLog) -or !(Select-String -LiteralPath $ImportLog -SimpleMatch $Marker -Quiet)) {throw "Asset generation did not finish: $Marker ($ImportLog)"}}
foreach($Asset in @('Audio/Explore','Audio/Combat','Audio/Ritual','Geometry/Column','Geometry/Portal','Geometry/Shrine','Geometry/Hood','Geometry/Mantle')) {if (!(Test-Path (Join-Path $Project "Content/Generated/Awakening/$Asset.uasset"))) {throw "Required generated asset missing: $Asset"}}
if (!(Test-Path (Join-Path $Project 'Content\Maps\Awakening.umap'))) {throw 'Map generation did not produce the required asset'}
if ($IncludeRigCandidate) {
    $RigLog=Join-Path $ImportDir ('rig-'+[guid]::NewGuid().ToString()+'.log')
    Invoke-Checked $Editor @($Uproject,'-run=pythonscript',"-script=$(Join-Path $PSScriptRoot 'import_rig_candidate.py')",'-unattended','-nullrhi','-nosplash',"-abslog=$RigLog")
    if (!(Test-Path $RigLog) -or !(Select-String -LiteralPath $RigLog -SimpleMatch 'SKELLY_RIG_CANDIDATE_READY mesh=1 clips=6' -Quiet)) {throw "Skeletal candidate import failed: $RigLog"}
    foreach($Asset in @('Returned','Idle','Walk','Run','Cast','Dodge','Hit')) {if (!(Test-Path (Join-Path $Project "Content/Generated/Awakening/Character/$Asset.uasset"))) {throw "Required rig asset missing: $Asset"}}
}

# Qualification only: original native map still uses its approved assets.
if ($CandidatePack) {
    $CandidatePath=(Resolve-Path $CandidatePack).Path
    $CandidateLog=Join-Path $ImportDir ('r44-candidates-'+[guid]::NewGuid().ToString()+'.log')
    $PreviousPack=$env:SKELL_R44_ASSET_PACK
    try {
        $env:SKELL_R44_ASSET_PACK=$CandidatePath
        Invoke-Checked $Editor @($Uproject,'-run=pythonscript',"-script=$(Join-Path $PSScriptRoot 'import_r44_candidates.py')",'-unattended','-nullrhi','-nosplash',"-abslog=$CandidateLog")
        if (!(Test-Path $CandidateLog) -or !(Select-String -LiteralPath $CandidateLog -SimpleMatch 'SKELL_R44_CANDIDATES_QUALIFIED' -Quiet)) {throw "Candidate qualification failed: $CandidateLog"}
    } finally {$env:SKELL_R44_ASSET_PACK=$PreviousPack}
}

Invoke-Checked $Uat @('BuildCookRun',"-project=$Uproject",'-platform=Win64','-clientconfig=Development','-build','-cook','-stage','-pak','-package','-archive',"-archivedirectory=$Output",'-map=/Game/Maps/Awakening','-unattended','-utf8output')
$Exe=Get-ChildItem $Output -Recurse -Filter 'SkellyOnline*.exe' | Where-Object {$_.DirectoryName -match '[\\/]Binaries[\\/]Win64$' -and $_.Name -notmatch 'CrashReport'} | Select-Object -First 1
if (!$Exe) {throw 'Packaging did not produce the expected game binary'}
# Test the actual packaged game binary (not the bootstrap launcher), with a bounded timeout.
$SmokeDir=Join-Path $Project 'build\native-smoke'
New-Item -ItemType Directory -Force -Path $SmokeDir | Out-Null
$SmokeLog=Join-Path $SmokeDir ('campaign-'+[guid]::NewGuid().ToString()+'.log')
$SmokeArgs=@('-nullrhi','-nosound','-unattended','-nosplash','-SkellySmoke',"-abslog=`"$SmokeLog`"")
if ($IncludeRigCandidate) {$SmokeArgs+= '-SkellyRequireRig'}
$Smoke=Start-Process -FilePath $Exe.FullName -WorkingDirectory $Exe.DirectoryName -ArgumentList $SmokeArgs -PassThru
if (!$Smoke.WaitForExit(120000)) {Stop-Process -Id $Smoke.Id -Force;throw 'Packaged native campaign smoke timed out'}
if ($Smoke.ExitCode -ne 0 -or !(Test-Path $SmokeLog) -or !(Select-String -LiteralPath $SmokeLog -SimpleMatch 'SKELLY_NATIVE_CAMPAIGN_SMOKE_PASS chapters=3 xp=450 relics=3' -Quiet)) {throw "Packaged native campaign smoke failed: $SmokeLog"}
$ActionLog=Join-Path $SmokeDir ('action-'+[guid]::NewGuid().ToString()+'.log')
$ActionSmoke=Start-Process -FilePath $Exe.FullName -WorkingDirectory $Exe.DirectoryName -ArgumentList @('-nullrhi','-nosound','-unattended','-nosplash','-SkellyActionSmoke',"-abslog=`"$ActionLog`"") -PassThru
if (!$ActionSmoke.WaitForExit(120000)) {Stop-Process -Id $ActionSmoke.Id -Force;throw 'Packaged action dungeon smoke timed out'}
if ($ActionSmoke.ExitCode -ne 0 -or !(Test-Path $ActionLog) -or !(Select-String -LiteralPath $ActionLog -SimpleMatch 'SKELLY_NATIVE_ACTION_SMOKE_PASS phases=3 waltzes=1 rewards=2' -Quiet)) {throw "Packaged action dungeon smoke failed: $ActionLog"}
$ExpeditionLog=Join-Path $SmokeDir ('expedition-'+[guid]::NewGuid().ToString()+'.log')
$ExpeditionSmoke=Start-Process -FilePath $Exe.FullName -WorkingDirectory $Exe.DirectoryName -ArgumentList @('-nullrhi','-nosound','-unattended','-nosplash','-SkellyExpeditionSmoke',"-abslog=`"$ExpeditionLog`"") -PassThru
if (!$ExpeditionSmoke.WaitForExit(120000)) {Stop-Process -Id $ExpeditionSmoke.Id -Force;throw 'Packaged expedition smoke timed out'}
if ($ExpeditionSmoke.ExitCode -ne 0 -or !(Test-Path $ExpeditionLog) -or !(Select-String -LiteralPath $ExpeditionLog -SimpleMatch 'SKELLY_NATIVE_EXPEDITION_SMOKE_PASS guards=3 phases=3' -Quiet)) {throw "Packaged expedition smoke failed: $ExpeditionLog"}
Write-Host "Package generated and all three headless smoke tests passed: $($Exe.FullName). Physical graphics and interactive input still require validation."
