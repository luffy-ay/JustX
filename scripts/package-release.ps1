param(
    [string] $Version = "1.0.17",
    [string] $Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root "XangetsuDesktop\XangetsuDesktop.csproj"
$packageRoot = Join-Path $root "release"
$staging = Join-Path $packageRoot "JustX-$Version"
$zipPath = Join-Path $packageRoot "JustX-$Version-win-x64.zip"
$checksumPath = Join-Path $packageRoot "SHA256SUMS.txt"

if (Test-Path $packageRoot) {
    Remove-Item $packageRoot -Recurse -Force
}
New-Item -ItemType Directory -Path $staging | Out-Null

$dotnet = Join-Path $root ".dotnet\dotnet.exe"
if (-not (Test-Path $dotnet)) {
    $dotnet = "dotnet"
}

$assemblyVersionMatch = [regex]::Match($Version, "^(\d+)\.(\d+)\.(\d+)")
if (-not $assemblyVersionMatch.Success) {
    throw "Version must start with a numeric semantic version such as 1.0.17"
}
$assemblyVersion = "{0}.{1}.{2}.0" -f
    $assemblyVersionMatch.Groups[1].Value,
    $assemblyVersionMatch.Groups[2].Value,
    $assemblyVersionMatch.Groups[3].Value

& $dotnet publish $project `
    --configuration $Configuration `
    --runtime win-x64 `
    --self-contained true `
    --nologo `
    --property:PublishSingleFile=false `
    --property:PublishReadyToRun=false `
    --property:DebugType=none `
    --property:DebugSymbols=false `
    --property:Version=$Version `
    --property:AssemblyVersion=$assemblyVersion `
    --property:FileVersion=$assemblyVersion `
    --output $staging

if ($LASTEXITCODE -ne 0) {
    throw "dotnet publish failed with exit code $LASTEXITCODE"
}

if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}
Compress-Archive -Path (Join-Path $staging "*") -DestinationPath $zipPath

$zipHash = (Get-FileHash -Algorithm SHA256 $zipPath).Hash.ToLowerInvariant()
$zipName = [System.IO.Path]::GetFileName($zipPath)
[System.IO.File]::WriteAllText(
    $checksumPath,
    "$zipHash  $zipName`r`n",
    [System.Text.Encoding]::ASCII
)

Write-Output "Package: $zipPath"
Write-Output "SHA256:  $zipHash"
