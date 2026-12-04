# Contributing to JustX

Contributions, bug fixes, and documentation improvements are welcome.

## Prerequisites

- Windows 10 or Windows 11 (x64)
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (for launching the desktop app)
- [Inno Setup 6](https://jrsoftware.org/isinfo.php) (optional, only required to build `*-Setup.exe`)

## Local development

```powershell
# Restore and build both the app and unit tests
dotnet restore JustX.sln
dotnet build JustX.sln -c Release --no-restore

# Run automated unit tests
dotnet test JustX.sln -c Release --no-build --verbosity normal

# Run the desktop app directly
dotnet run --project XangetsuDesktop\XangetsuDesktop.csproj
```

## Versioning & packaging

Version numbers are centralized in [`Directory.Build.props`](Directory.Build.props).

To create a self-contained ZIP archive (and Windows installer when Inno Setup 6 is installed):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\package-release.ps1
```

Pass `-Version <x.y.z>` to override the version from `Directory.Build.props`, and `-RequireInstaller` to fail if `ISCC.exe` is missing.

## Project structure

- `XangetsuDesktop/MainWindow.xaml(.cs)` — WPF desktop window, WebView2 host, dark title bar, fullscreen and external link handling.
- `XangetsuDesktop/LocalServer.cs` — Loopback HTTP server on `127.0.0.1` serving `wwwroot/` and proxying upstream API, image, subtitle, and HLS/range requests.
- `XangetsuDesktop/wwwroot/` — Hash-routed HTML/CSS/JavaScript UI.
- `XangetsuDesktop.Tests/` — xUnit test suite covering static path isolation, CORS headers, proxy validation, and HLS playlist rewriting.
- `installer/JustX.iss` — Inno Setup 6 installer script.

## Pull requests

1. Keep changes focused and preserve third-party attributions to Xangetsu, ProjectJust, and JustAnime.
2. Make sure `dotnet test JustX.sln -c Release` passes before opening a PR.
3. Describe manual verification steps for any WPF, WebView2, or frontend UI changes.
