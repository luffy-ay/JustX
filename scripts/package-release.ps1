param(
    [string] $Version = "",
    [string] $Configuration = "Release",
    [switch] $RequireInstaller
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$propsPath = Join-Path $root "Directory.Build.props"
if ([string]::IsNullOrWhiteSpace($Version)) {
    if (-not (Test-Path $propsPath)) {
        throw "Directory.Build.props was not found and no -Version was supplied."
    }
    [xml] $propsXml = Get-Content $propsPath
    $versionNode = $propsXml.SelectSingleNode("/Project/PropertyGroup/Version")
    $Version = if ($null -ne $versionNode) { $versionNode.InnerText.Trim() } else { "" }
    if ([string]::IsNullOrWhiteSpace($Version)) {
        throw "Could not determine default Version from Directory.Build.props."
    }
}

$project = Join-Path $root "XangetsuDesktop\XangetsuDesktop.csproj"
$packageRoot = Join-Path $root "release"
$staging = Join-Path $packageRoot "JustX-$Version"
$zipPath = Join-Path $packageRoot "JustX-$Version-win-x64.zip"
$installerPath = Join-Path $packageRoot "JustX-$Version-Setup.exe"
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
    throw "Version must start with a numeric semantic version such as 1.0.18"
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

$iscc = (Get-Command "ISCC.exe" -ErrorAction SilentlyContinue).Source
if (-not $iscc) {
    $candidates = @(
        "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe",
        "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
        "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
    )
    $iscc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}

if ($iscc) {
    & $iscc "/DAppVersion=$Version" (Join-Path $root "installer\JustX.iss")
    if ($LASTEXITCODE -ne 0) {
        throw "Inno Setup compilation failed with exit code $LASTEXITCODE"
    }
} elseif ($RequireInstaller) {
    throw "Inno Setup 6 is required. Install it from https://jrsoftware.org/isinfo.php"
}

$artifacts = @($zipPath)
if (Test-Path $installerPath) {
    $artifacts += $installerPath
}
$checksums = foreach ($artifact in $artifacts) {
    $hash = (Get-FileHash -Algorithm SHA256 $artifact).Hash.ToLowerInvariant()
    "$hash  $([System.IO.Path]::GetFileName($artifact))"
}
[System.IO.File]::WriteAllText(
    $checksumPath,
    (($checksums -join "`r`n") + "`r`n"),
    [System.Text.Encoding]::ASCII
)

Write-Output "Package: $zipPath"
if (Test-Path $installerPath) {
    Write-Output "Installer: $installerPath"
}
Get-Content $checksumPath
