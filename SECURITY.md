# Security Policy

## Supported versions

Security fixes are applied to the latest release on the `main` branch (`1.0.x`).

## Scope & trust model

- **Loopback server:** JustX runs an ephemeral `HttpListener` bound strictly to `127.0.0.1` with CORS headers restricted to the local app origin (`http://127.0.0.1:<port>` / `http://localhost:<port>`).
- **Local storage:** Settings, library lists, and watch/reading history are stored locally in the WebView2 user profile under `%LOCALAPPDATA%\JustX\WebView2`, and cached artwork is stored under `%LOCALAPPDATA%\JustX\cache`.
- **Unofficial client:** JustX is not affiliated with Xangetsu, ProjectJust, JustAnime, or AniList and does not store account credentials.

## Reporting a vulnerability

Please **do not** open a public issue for security vulnerabilities.

Instead, report security concerns privately using [GitHub Security Advisories](https://github.com/luffy-ay/JustX/security/advisories/new) with:

- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Affected version (`Help / Settings` badge or release tag)

Reports will be acknowledged and addressed as promptly as possible.
