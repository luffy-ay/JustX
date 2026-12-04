# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.19] - 2026-12-04

### Added
- `JustX.sln` solution and `XangetsuDesktop.Tests` xUnit test suite covering static path boundaries, CORS headers, URL validation, `/app-info`, and HLS playlist rewriting.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`), MIT `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.editorconfig`, `.gitattributes`, and issue/PR templates.
- `/app-info` endpoint in `LocalServer` to serve dynamic version badges in the UI.
- Dedicated `WebView2RuntimeNotFoundException` handling in `MainWindow` with an option to open Microsoft's WebView2 download page.

### Changed
- Centralized build versioning in `Directory.Build.props` (`scripts/package-release.ps1` and `.github/workflows/release.yml` now read it automatically when omitted).
- Updated repository and installer metadata URLs from `Noneknows0098/JustX` to `luffy-ay/JustX`.
- Restricted `LocalServer` CORS and `Cross-Origin-Resource-Policy` headers to the local loopback origin and tightened static directory prefix validation and cached image MIME lookup.
- Updated `app.manifest` identity to `JustX.app`, removed unused window messages and stale image assets, and ensured player volume shortcuts persist settings and unmute state.

## [1.0.18] - 2026-12-03

### Added
- Native Windows window controls (`SingleBorderWindow`), embedded `justx.ico` application icon, and Inno Setup 6 Windows installer (`JustX-1.0.18-Setup.exe`) with Start Menu and optional desktop shortcut integration.

## [1.0.17] - 2026-12-03

### Added
- Initial Windows PC release of JustX built with WPF, WebView2, `.NET 8`, `hls.js`, and `LocalServer` proxy for anime streaming and manga reading.

[Unreleased]: https://github.com/luffy-ay/JustX/compare/v1.0.19...HEAD
[1.0.19]: https://github.com/luffy-ay/JustX/compare/v1.0.18...v1.0.19
[1.0.18]: https://github.com/luffy-ay/JustX/compare/v1.0.17...v1.0.18
[1.0.17]: https://github.com/luffy-ay/JustX/releases/tag/v1.0.17
