# JustX

<img align="right" width="104" src="XangetsuDesktop/Assets/logo.png" alt="JustX app icon">

[![CI](https://github.com/luffy-ay/JustX/actions/workflows/ci.yml/badge.svg)](https://github.com/luffy-ay/JustX/actions/workflows/ci.yml)
[![Release](https://github.com/luffy-ay/JustX/actions/workflows/release.yml/badge.svg)](https://github.com/luffy-ay/JustX/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-white.svg)](LICENSE)
![Platform: Windows x64](https://img.shields.io/badge/Platform-Windows%20x64-blue.svg)
![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4.svg)

An unofficial Windows desktop adaptation of [Xangetsu](https://projectjust.xyz), with a native WPF shell and a locally served HTML/CSS/JavaScript interface. Browse anime and manga, manage a personal library, and watch or read through services provided by [JustAnime](https://justanime.to).

**[Download the Windows x64 installer - v1.0.19](https://github.com/luffy-ay/JustX/releases/download/v1.0.19/JustX-1.0.19-Setup.exe)**<br>
[ZIP build](https://github.com/luffy-ay/JustX/releases/download/v1.0.19/JustX-1.0.19-win-x64.zip) · [All releases and checksums](https://github.com/luffy-ay/JustX/releases)

## Install

- **Windows x64:** Run the installer above. It adds JustX to the Start menu; a desktop shortcut is optional.
- **Requirements:** The packaged app includes .NET 8 and does not require the .NET SDK. It needs the **Microsoft Edge WebView2 Runtime**; if it is missing, JustX prompts to open the [Microsoft WebView2 download page](https://developer.microsoft.com/microsoft-edge/webview2/).
- **ZIP build:** Extract the ZIP and run `JustX.exe`.

## What you can do

- Find anime and manga with filters for genre, format, status, and year.
- Browse seasonal schedules, title details, episode lists, and chapters.
- Watch with playback controls, subtitle options, resume progress, and skip-intro/autoplay settings.
- Read manga with adjustable page width, spacing, and background.
- Keep a local library and watch/reading history without creating an account.

## How it works

JustX runs as a standalone Windows app; no separate browser app is needed (the WebView2 Runtime is required). Its WPF window hosts the bundled interface in WebView2. A small C# server on loopback (`127.0.0.1`) serves that interface and proxies the catalogue, image, subtitle, and stream requests. Settings, library entries, and reading/watch progress are stored in the local WebView2 profile.

```mermaid
flowchart LR
    WPF["WPF desktop window"] -->|"hosts"| UI["WebView2<br/>bundled HTML, CSS, and JavaScript"]
    UI <-->|"localhost HTTP"| Server["C# loopback server<br/>UI files and request proxy"]
    Server -->|"catalogue and media requests"| JA["JustAnime services"]
    UI -->|"localStorage"| Profile["WebView2 profile<br/>settings, library, history"]
```

## Screenshots

| Home | Anime | Manga |
| --- | --- | --- |
| <img src="docs/screenshots/home.png" alt="JustX Home" width="100%"> | <img src="docs/screenshots/anime.png" alt="JustX Anime" width="100%"> | <img src="docs/screenshots/manga.png" alt="JustX Manga" width="100%"> |
| Schedule | Library | Settings |
| <img src="docs/screenshots/schedule.png" alt="JustX Schedule" width="100%"> | <img src="docs/screenshots/library.png" alt="JustX Library" width="100%"> | <img src="docs/screenshots/settings.png" alt="JustX Settings" width="100%"> |

## Build & test from source

Requires the **[.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)**. The WebView2 and test packages are restored automatically.

```powershell
# Build and run unit tests
dotnet test JustX.sln -c Release

# Publish a self-contained Windows x64 build
dotnet publish XangetsuDesktop\XangetsuDesktop.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=false -o dist
```

To package a release locally (defaults to the version in [`Directory.Build.props`](Directory.Build.props)), install Inno Setup 6 and run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\package-release.ps1
```

The script creates a ZIP and SHA256 checksum; with Inno Setup 6 installed, it also creates the Windows installer. Tagged releases (`v*`) are tested, packaged, and published automatically by the [release workflow](.github/workflows/release.yml).

## Project layout

```text
JustX.sln               Visual Studio / .NET solution
Directory.Build.props   Centralized build and version configuration
XangetsuDesktop\
  LocalServer.cs        Loopback HTTP server and API/media proxy
  MainWindow.xaml(.cs)  WPF window and WebView2 host
  wwwroot\              Bundled HTML, CSS, JavaScript, and assets
XangetsuDesktop.Tests\  Automated xUnit test suite
installer\
  JustX.iss             Inno Setup 6 Windows installer definition
scripts\
  package-release.ps1   Build and package release artifacts
```

## Documentation & policies

- [Contributing guide](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)
- [Security policy](SECURITY.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [MIT License](LICENSE)

## Credits and attribution

JustX is an unofficial forked PC adaptation of **Xangetsu**, the original application experience from **ProjectJust**, and uses the **JustAnime** catalogue and streaming services. It is not an official Xangetsu, ProjectJust, or JustAnime release. All names, services, and media belong to their respective owners.

- Original app: [Xangetsu](https://projectjust.xyz)
- Original project: [ProjectJust](https://projectjust.xyz)
- Catalogue and media services: [JustAnime](https://justanime.to)
