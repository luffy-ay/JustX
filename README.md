# JustX Desktop

A native Windows desktop client for the JustAnime catalogue, forked from the
Xangetsu experience and rebuilt with custom JustX branding. Built with
WPF + WebView2 on .NET 8, with a local C# server that proxies the upstream API
and media so the HTML/CSS/JS UI can run without CORS or hotlink restrictions.

## Credits and attribution

**JustX is an unofficial, forked PC adaptation of [Xangetsu](https://projectjust.xyz).**
It builds upon the original Xangetsu application experience and uses the
[JustAnime](https://justanime.to) catalogue and streaming infrastructure.

- Original app: [Xangetsu](https://projectjust.xyz)
- Original project/website: [ProjectJust](https://projectjust.xyz)
- Catalogue and API provider: [JustAnime](https://justanime.to)

Xangetsu, ProjectJust, JustAnime, and all associated names and media belong to
their respective owners. JustX is not an official Xangetsu, ProjectJust, or
JustAnime release.

## Run the app

A ready-to-run build is in `dist\`:

```
dist\JustX.exe
```

The build is self-contained (bundles .NET 8), so no SDK is required. It does
need the **Microsoft Edge WebView2 Runtime**, which ships with Windows 10/11
and is present on almost every current machine.

For a normal Windows installation, run `JustX-1.0.18-Setup.exe` from the
[latest release](https://github.com/Noneknows0098/JustX/releases/latest).
The installer adds JustX to Start, optionally creates a desktop shortcut, and
registers it in Windows Apps & Features.

## Features

- **Home** — trending hero carousel, continue-watching rail, genre browser,
  and popular/airing/upcoming anime + manga rails.
- **Explore** — anime and manga search with genre/format/status/year filters,
  result counts, and load-more.
- **Schedule** — seven-day airing schedule with day tabs.
- **Anime detail** — metadata, synopsis, genres, gallery, characters, related
  titles, episode list with pagination and jump-to-episode.
- **Player** — HLS playback via bundled hls.js, quality/audio/server switching,
  subtitles with adjustable size, resume position, autoplay, skip-intro, and a
  fullscreen mode driven by the native window.
- **Manga detail** — source and language switching, chapter sort, jump-to-
  chapter, and related titles.
- **Manga reader** — continuous reader with adjustable width/gap/background,
  saved progress, chapter navigation, and keyboard shortcuts.
- **Library** — planned/watching/completed/on-hold/dropped lists plus watch and
  reading history.
- **Settings** — title language, subtitle size, preferred audio/server,
  autoplay, skip-intro, reader defaults, and clear-data.

Data is stored locally in `localStorage` inside the WebView2 profile. There are
no accounts or downloads in this build.

## Project layout

```
XangetsuDesktop\
  LocalServer.cs        Local HttpListener: API/media/HLS/subtitle proxy + static files
  MainWindow.xaml(.cs)  WPF window, WebView2 host, fullscreen + external links
  wwwroot\              HTML/CSS/JS UI served by the local server
    index.html
    css\app.css
    js\core.js home.js explore.js anime.js manga.js library.js
    js\hls.min.js       Bundled HLS player library
    assets\             Logo, fonts, brand images
```

## Build from source

```
.dotnet\dotnet.exe publish XangetsuDesktop\XangetsuDesktop.csproj ^
  -c Release -r win-x64 --self-contained true -p:PublishSingleFile=false -o dist
```

## Create a release package

Run the release packaging script from PowerShell:

```
powershell -ExecutionPolicy Bypass -File scripts\package-release.ps1 -Version 1.0.18
```

This produces `release\JustX-1.0.18-win-x64.zip` and a SHA256 checksum.
Install Inno Setup 6 to also generate `release\JustX-1.0.18-Setup.exe`.
A release tagged `v1.0.18` can be packaged and published automatically
through `.github\workflows\release.yml`.

Requires the .NET 8 SDK. The WebView2 NuGet package is restored automatically.

## Notes

- Upstream requests identify as `Xangetsu/1.0.17`.
- Manga page images are loaded through the signed `page.proxy` URL; direct
  page URLs return 403.
- This is an unofficial client and is not affiliated with JustAnime or AniList.
