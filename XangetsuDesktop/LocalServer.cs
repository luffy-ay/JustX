using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace XangetsuDesktop;

/// <summary>
/// A tiny loopback HTTP server that:
///  - serves the static web UI out of wwwroot
///  - proxies JustAnime API calls (adds the app's User-Agent / Origin headers)
///  - proxies images and subtitles (with optional Referer)
///  - proxies HLS playlists + segments, rewriting URIs so playback works with custom headers
///  - proxies direct video files with Range support
/// </summary>
public sealed class LocalServer : IDisposable
{
    private const string ApiBase = "https://core.justanime.to";
    private const string AppUserAgent = "Xangetsu/1.0.17";

    private readonly HttpListener _listener = new();
    private readonly HttpClient _http;
    private readonly string _root;
    private readonly string _rootWithSep;
    private readonly string _cacheDir;
    private readonly CancellationTokenSource _cts = new();
    private readonly ConcurrentDictionary<string, CacheEntry> _cache = new();
    private readonly Regex _uriAttr = new("URI=\"([^\"]+)\"", RegexOptions.Compiled);

    public int Port { get; }
    public string BaseUrl => $"http://127.0.0.1:{Port}/";

    private sealed record CacheEntry(DateTime At, byte[] Data, string ContentType);

    public LocalServer(string root)
    {
        _root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root));
        _rootWithSep = Path.EndsInDirectorySeparator(_root)
            ? _root
            : _root + Path.DirectorySeparatorChar;
        _cacheDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "JustX", "cache");
        Directory.CreateDirectory(_cacheDir);

        Port = GetFreePort();
        _listener.Prefixes.Add($"http://127.0.0.1:{Port}/");

        var handler = new HttpClientHandler
        {
            AutomaticDecompression = DecompressionMethods.All,
            UseCookies = false,
            AllowAutoRedirect = true,
        };
        _http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(100) };
        _http.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", AppUserAgent);
    }

    public void Start()
    {
        _listener.Start();
        _ = Task.Run(AcceptLoopAsync);
    }

    private async Task AcceptLoopAsync()
    {
        while (!_cts.IsCancellationRequested)
        {
            HttpListenerContext ctx;
            try
            {
                ctx = await _listener.GetContextAsync().ConfigureAwait(false);
            }
            catch
            {
                break;
            }
            _ = Task.Run(() => HandleAsync(ctx));
        }
    }

    private async Task HandleAsync(HttpListenerContext ctx)
    {
        try
        {
            AddCors(ctx);
            if (ctx.Request.HttpMethod.Equals("OPTIONS", StringComparison.OrdinalIgnoreCase))
            {
                ctx.Response.StatusCode = 204;
                ctx.Response.Close();
                return;
            }

            var path = ctx.Request.Url?.AbsolutePath ?? "/";
            if (path.Equals("/health", StringComparison.OrdinalIgnoreCase))
            {
                await SendTextAsync(ctx, "ok", "text/plain").ConfigureAwait(false);
                return;
            }
            if (path.Equals("/app-info", StringComparison.OrdinalIgnoreCase))
            {
                var infoJson = JsonSerializer.Serialize(new { name = "JustX", version = GetAppVersion() });
                await SendTextAsync(ctx, infoJson, "application/json; charset=utf-8").ConfigureAwait(false);
                return;
            }
            if (path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase))
            {
                await ProxyApiAsync(ctx).ConfigureAwait(false);
                return;
            }
            if (path.Equals("/img", StringComparison.OrdinalIgnoreCase))
            {
                await ProxyImageAsync(ctx).ConfigureAwait(false);
                return;
            }
            if (path.Equals("/sub", StringComparison.OrdinalIgnoreCase))
            {
                await ProxySubtitleAsync(ctx).ConfigureAwait(false);
                return;
            }
            if (path.Equals("/hls", StringComparison.OrdinalIgnoreCase))
            {
                await ProxyHlsAsync(ctx).ConfigureAwait(false);
                return;
            }
            if (path.Equals("/stream", StringComparison.OrdinalIgnoreCase))
            {
                await ProxyStreamAsync(ctx).ConfigureAwait(false);
                return;
            }

            await ServeStaticAsync(ctx, path).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"LocalServer error: {ex}");
            try
            {
                if (!ctx.Response.OutputStream.CanWrite) return;
                await SendTextAsync(ctx, "proxy error: " + ex.Message, "text/plain", 502).ConfigureAwait(false);
            }
            catch { /* response already gone */ }
        }
    }

    // ---------- static files ----------

    internal string? ResolveStaticPath(string path)
    {
        var rel = Uri.UnescapeDataString(path.TrimStart('/'))
            .Replace('/', Path.DirectorySeparatorChar);
        if (string.IsNullOrWhiteSpace(rel)) rel = "index.html";
        var full = Path.GetFullPath(Path.Combine(_root, rel));
        if (!full.StartsWith(_rootWithSep, StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
            return null;
        return full;
    }

    private async Task ServeStaticAsync(HttpListenerContext ctx, string path)
    {
        var full = ResolveStaticPath(path);
        if (full is null)
        {
            await SendTextAsync(ctx, "not found", "text/plain", 404).ConfigureAwait(false);
            return;
        }

        ctx.Response.StatusCode = 200;
        ctx.Response.ContentType = MimeFor(Path.GetExtension(full));
        ctx.Response.Headers["Cache-Control"] = "no-cache";
        var info = new FileInfo(full);
        ctx.Response.ContentLength64 = info.Length;
        await using var fs = File.OpenRead(full);
        await fs.CopyToAsync(ctx.Response.OutputStream).ConfigureAwait(false);
        ctx.Response.Close();
    }

    private static string MimeFor(string ext) => ext.ToLowerInvariant() switch
    {
        ".html" or ".htm" => "text/html; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".js" or ".mjs" => "text/javascript; charset=utf-8",
        ".json" => "application/json; charset=utf-8",
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".webp" => "image/webp",
        ".gif" => "image/gif",
        ".svg" => "image/svg+xml",
        ".ico" => "image/x-icon",
        ".woff" => "font/woff",
        ".woff2" => "font/woff2",
        ".ttf" => "font/ttf",
        ".otf" => "font/otf",
        ".wasm" => "application/wasm",
        ".vtt" => "text/vtt; charset=utf-8",
        _ => "application/octet-stream",
    };

    // ---------- API ----------

    private async Task ProxyApiAsync(HttpListenerContext ctx)
    {
        var target = ApiBase + ctx.Request.Url!.PathAndQuery;
        using var req = new HttpRequestMessage(HttpMethod.Get, target);
        req.Headers.TryAddWithoutValidation("User-Agent", AppUserAgent);
        req.Headers.TryAddWithoutValidation("Accept", "application/json");
        req.Headers.TryAddWithoutValidation("Origin", "https://justanime.to");
        req.Headers.TryAddWithoutValidation("Referer", "https://justanime.to/");

        using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, _cts.Token)
            .ConfigureAwait(false);
        ctx.Response.StatusCode = (int)resp.StatusCode;
        ctx.Response.ContentType = resp.Content.Headers.ContentType?.ToString() ?? "application/json; charset=utf-8";
        ctx.Response.Headers["Cache-Control"] = "no-store";
        var bytes = await resp.Content.ReadAsByteArrayAsync(_cts.Token).ConfigureAwait(false);
        ctx.Response.ContentLength64 = bytes.Length;
        await ctx.Response.OutputStream.WriteAsync(bytes, _cts.Token).ConfigureAwait(false);
        ctx.Response.Close();
    }

    // ---------- images ----------

    private async Task ProxyImageAsync(HttpListenerContext ctx)
    {
        var q = ctx.Request.QueryString;
        var url = q["url"];
        if (!IsHttpUrl(url))
        {
            await SendTextAsync(ctx, "bad url", "text/plain", 400).ConfigureAwait(false);
            return;
        }

        var referer = q["ref"] ?? "";
        var origin = q["origin"] ?? "";
        var key = Hash(url + "|" + referer + "|" + origin);

        var cacheFile = Path.Combine(_cacheDir, "img-" + key);
        if (File.Exists(cacheFile) && DateTime.UtcNow - File.GetLastWriteTimeUtc(cacheFile) < TimeSpan.FromDays(7))
        {
            var bytes = await File.ReadAllBytesAsync(cacheFile).ConfigureAwait(false);
            ctx.Response.StatusCode = 200;
            ctx.Response.ContentType = MimeFor(ExtensionFromUrl(url));
            ctx.Response.Headers["Cache-Control"] = "public, max-age=604800";
            ctx.Response.ContentLength64 = bytes.Length;
            await ctx.Response.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
            ctx.Response.Close();
            return;
        }

        using var req = BuildRequest(url!, referer, origin);
        using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, _cts.Token)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            await SendTextAsync(ctx, "image upstream " + (int)resp.StatusCode, "text/plain", (int)resp.StatusCode)
                .ConfigureAwait(false);
            return;
        }

        var data = await resp.Content.ReadAsByteArrayAsync(_cts.Token).ConfigureAwait(false);
        if (data.Length < 8_000_000)
        {
            try { await File.WriteAllBytesAsync(cacheFile, data).ConfigureAwait(false); } catch { }
        }

        ctx.Response.StatusCode = 200;
        ctx.Response.ContentType = resp.Content.Headers.ContentType?.ToString()
            ?? MimeFor(ExtensionFromUrl(url));
        ctx.Response.Headers["Cache-Control"] = "public, max-age=604800";
        ctx.Response.ContentLength64 = data.Length;
        await ctx.Response.OutputStream.WriteAsync(data, _cts.Token).ConfigureAwait(false);
        ctx.Response.Close();
    }

    // ---------- subtitles ----------

    private async Task ProxySubtitleAsync(HttpListenerContext ctx)
    {
        var q = ctx.Request.QueryString;
        var url = q["url"];
        if (!IsHttpUrl(url))
        {
            await SendTextAsync(ctx, "bad url", "text/plain", 400).ConfigureAwait(false);
            return;
        }

        var referer = q["ref"] ?? "";
        var origin = q["origin"] ?? "";
        using var req = BuildRequest(url!, referer, origin);
        using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseContentRead, _cts.Token)
            .ConfigureAwait(false);
        if (!resp.IsSuccessStatusCode)
        {
            await SendTextAsync(ctx, "subtitle upstream " + (int)resp.StatusCode, "text/plain", (int)resp.StatusCode)
                .ConfigureAwait(false);
            return;
        }

        var text = await resp.Content.ReadAsStringAsync(_cts.Token).ConfigureAwait(false);
        await SendTextAsync(ctx, text, "text/vtt; charset=utf-8").ConfigureAwait(false);
    }

    // ---------- HLS ----------

    private async Task ProxyHlsAsync(HttpListenerContext ctx)
    {
        var q = ctx.Request.QueryString;
        var url = q["url"];
        if (!IsHttpUrl(url))
        {
            await SendTextAsync(ctx, "bad url", "text/plain", 400).ConfigureAwait(false);
            return;
        }
        var referer = q["ref"] ?? "";
        var origin = q["origin"] ?? "";

        // Playlist caching keeps hls.js from hammering the upstream while it settles.
        var cacheKey = "hls|" + url + "|" + referer;
        if (_cache.TryGetValue(cacheKey, out var cached) && DateTime.UtcNow - cached.At < TimeSpan.FromSeconds(4))
        {
            await SendBytesAsync(ctx, cached.Data, cached.ContentType).ConfigureAwait(false);
            return;
        }

        using var req = BuildRequest(url!, referer, origin);
        using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, _cts.Token)
            .ConfigureAwait(false);

        var contentType = resp.Content.Headers.ContentType?.ToString() ?? "";
        var isPlaylist = url!.Contains(".m3u8", StringComparison.OrdinalIgnoreCase)
                         || contentType.Contains("mpegurl", StringComparison.OrdinalIgnoreCase);

        if (!resp.IsSuccessStatusCode)
        {
            await SendTextAsync(ctx, "stream upstream " + (int)resp.StatusCode + " for " + url,
                "text/plain", (int)resp.StatusCode).ConfigureAwait(false);
            return;
        }

        if (isPlaylist)
        {
            var text = await resp.Content.ReadAsStringAsync(_cts.Token).ConfigureAwait(false);
            if (!text.TrimStart().StartsWith("#EXTM3U", StringComparison.OrdinalIgnoreCase))
            {
                // Some hosts answer with an HTML challenge page.
                await SendTextAsync(ctx, text, "text/plain", 502).ConfigureAwait(false);
                return;
            }

            var baseUri = new Uri(url);
            var rewritten = RewritePlaylist(text, baseUri, referer, origin);
            var bytes = Encoding.UTF8.GetBytes(rewritten);
            PrunePlaylistCache();
            _cache[cacheKey] = new CacheEntry(DateTime.UtcNow, bytes, "application/vnd.apple.mpegurl");
            await SendBytesAsync(ctx, bytes, "application/vnd.apple.mpegurl").ConfigureAwait(false);
            return;
        }

        await CopyBinaryResponseAsync(ctx, resp).ConfigureAwait(false);
    }

    internal string RewritePlaylist(string text, Uri baseUri, string referer, string origin)
    {
        var sb = new StringBuilder(text.Length + 256);
        using var reader = new StringReader(text);
        string? line;
        while ((line = reader.ReadLine()) != null)
        {
            if (line.Length == 0)
            {
                sb.Append('\n');
                continue;
            }

            if (line[0] == '#')
            {
                // Rewrite URI="..." attributes (keys, media renditions, init maps, iframe playlists).
                var replaced = _uriAttr.Replace(line, m =>
                {
                    var raw = m.Groups[1].Value;
                    if (!Uri.TryCreate(baseUri, raw, out var abs)) return m.Value;
                    return "URI=\"" + BuildProxyUrl(abs.ToString(), referer, origin) + "\"";
                });
                sb.Append(replaced).Append('\n');
                continue;
            }

            if (Uri.TryCreate(baseUri, line.Trim(), out var target))
            {
                sb.Append(BuildProxyUrl(target.ToString(), referer, origin)).Append('\n');
            }
            else
            {
                sb.Append(line).Append('\n');
            }
        }
        return sb.ToString();
    }

    private static string BuildProxyUrl(string url, string referer, string origin)
    {
        var sb = new StringBuilder("/hls?url=");
        sb.Append(Uri.EscapeDataString(url));
        if (!string.IsNullOrEmpty(referer)) sb.Append("&ref=").Append(Uri.EscapeDataString(referer));
        if (!string.IsNullOrEmpty(origin)) sb.Append("&origin=").Append(Uri.EscapeDataString(origin));
        return sb.ToString();
    }

    // ---------- direct video ----------

    private async Task ProxyStreamAsync(HttpListenerContext ctx)
    {
        var q = ctx.Request.QueryString;
        var url = q["url"];
        if (!IsHttpUrl(url))
        {
            await SendTextAsync(ctx, "bad url", "text/plain", 400).ConfigureAwait(false);
            return;
        }
        var referer = q["ref"] ?? "";
        var origin = q["origin"] ?? "";
        using var req = BuildRequest(url!, referer, origin);
        var range = ctx.Request.Headers["Range"];
        if (!string.IsNullOrEmpty(range)) req.Headers.TryAddWithoutValidation("Range", range);
        using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, _cts.Token)
            .ConfigureAwait(false);
        await CopyBinaryResponseAsync(ctx, resp).ConfigureAwait(false);
    }

    private static async Task CopyBinaryResponseAsync(HttpListenerContext ctx, HttpResponseMessage resp)
    {
        ctx.Response.StatusCode = (int)resp.StatusCode;
        ctx.Response.ContentType = resp.Content.Headers.ContentType?.ToString() ?? "application/octet-stream";
        if (resp.Content.Headers.ContentLength is long len) ctx.Response.ContentLength64 = len;
        if (resp.Content.Headers.ContentRange is not null)
            ctx.Response.Headers["Content-Range"] = resp.Content.Headers.ContentRange.ToString();
        if (resp.Headers.AcceptRanges.Count > 0)
            ctx.Response.Headers["Accept-Ranges"] = string.Join(", ", resp.Headers.AcceptRanges);
        ctx.Response.Headers["Cache-Control"] = "no-store";

        await using var stream = await resp.Content.ReadAsStreamAsync().ConfigureAwait(false);
        await stream.CopyToAsync(ctx.Response.OutputStream).ConfigureAwait(false);
        ctx.Response.Close();
    }

    // ---------- helpers ----------

    private HttpRequestMessage BuildRequest(string url, string referer, string origin)
    {
        var req = new HttpRequestMessage(HttpMethod.Get, url);
        req.Headers.TryAddWithoutValidation("User-Agent", AppUserAgent);
        req.Headers.TryAddWithoutValidation("Accept", "*/*");
        if (!string.IsNullOrEmpty(referer)) req.Headers.TryAddWithoutValidation("Referer", referer);
        if (!string.IsNullOrEmpty(origin)) req.Headers.TryAddWithoutValidation("Origin", origin);
        return req;
    }

    internal static string GetAppVersion()
    {
        var info = typeof(LocalServer).Assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()
            ?.InformationalVersion;
        if (!string.IsNullOrWhiteSpace(info))
        {
            var plus = info.IndexOf('+');
            return plus > 0 ? info[..plus] : info;
        }
        var ver = typeof(LocalServer).Assembly.GetName().Version;
        return ver is not null ? $"{ver.Major}.{ver.Minor}.{ver.Build}" : "1.0.18";
    }

    internal static string ExtensionFromUrl(string? url)
    {
        if (Uri.TryCreate(url, UriKind.Absolute, out var uri))
            return Path.GetExtension(uri.AbsolutePath);
        return Path.GetExtension(url ?? string.Empty);
    }

    private void PrunePlaylistCache()
    {
        if (_cache.Count <= 64) return;
        var cutoff = DateTime.UtcNow - TimeSpan.FromSeconds(10);
        foreach (var kv in _cache)
        {
            if (kv.Value.At < cutoff) _cache.TryRemove(kv.Key, out _);
        }
    }

    private static bool IsHttpUrl(string? url)
        => Uri.TryCreate(url, UriKind.Absolute, out var u)
           && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps);

    private static string Hash(string value)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant()[..32];

    private void AddCors(HttpListenerContext ctx)
    {
        var reqOrigin = ctx.Request.Headers["Origin"];
        var allowedOrigin = $"http://127.0.0.1:{Port}";
        var allowedLocalhost = $"http://localhost:{Port}";
        ctx.Response.Headers["Access-Control-Allow-Origin"] =
            string.Equals(reqOrigin, allowedLocalhost, StringComparison.OrdinalIgnoreCase)
                ? allowedLocalhost
                : allowedOrigin;
        ctx.Response.Headers["Vary"] = "Origin";
        ctx.Response.Headers["Access-Control-Allow-Headers"] = "*";
        ctx.Response.Headers["Access-Control-Allow-Methods"] = "GET, HEAD, OPTIONS";
        ctx.Response.Headers["Cross-Origin-Resource-Policy"] = "same-origin";
    }

    private static async Task SendBytesAsync(HttpListenerContext ctx, byte[] data, string contentType, int status = 200)
    {
        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = contentType;
        ctx.Response.ContentLength64 = data.Length;
        await ctx.Response.OutputStream.WriteAsync(data).ConfigureAwait(false);
        ctx.Response.Close();
    }

    private static Task SendTextAsync(HttpListenerContext ctx, string text, string contentType, int status = 200)
        => SendBytesAsync(ctx, Encoding.UTF8.GetBytes(text), contentType, status);

    private static int GetFreePort()
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        var port = ((IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return port;
    }

    public void Dispose()
    {
        try { _cts.Cancel(); } catch { }
        try { _listener.Stop(); _listener.Close(); } catch { }
        _http.Dispose();
        _cts.Dispose();
    }
}
