using System.Net;
using System.Net.Http;
using System.Text.Json;
using Xunit;

namespace XangetsuDesktop.Tests;

public sealed class LocalServerTests : IDisposable
{
    private readonly string _tempDir;
    private readonly string _wwwroot;
    private readonly string _siblingSecretDir;
    private readonly LocalServer _server;
    private readonly HttpClient _client;

    public LocalServerTests()
    {
        _tempDir = Path.Combine(Path.GetTempPath(), "justx-tests-" + Guid.NewGuid().ToString("N"));
        _wwwroot = Path.Combine(_tempDir, "wwwroot");
        _siblingSecretDir = Path.Combine(_tempDir, "wwwroot_secret");
        Directory.CreateDirectory(_wwwroot);
        Directory.CreateDirectory(_siblingSecretDir);

        File.WriteAllText(Path.Combine(_wwwroot, "index.html"), "<!doctype html><title>JustX</title>");
        File.WriteAllText(Path.Combine(_siblingSecretDir, "secret.txt"), "top-secret");

        _server = new LocalServer(_wwwroot);
        _server.Start();
        _client = new HttpClient { BaseAddress = new Uri(_server.BaseUrl) };
    }

    public void Dispose()
    {
        _client.Dispose();
        _server.Dispose();
        try
        {
            if (Directory.Exists(_tempDir))
                Directory.Delete(_tempDir, recursive: true);
        }
        catch
        {
            // Ignore transient file locks during test cleanup.
        }
    }

    [Fact]
    public async Task HealthEndpoint_ReturnsOkAndLocalCorsHeaders()
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, "/health");
        req.Headers.Add("Origin", "https://evil.example");

        using var resp = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.Equal("ok", await resp.Content.ReadAsStringAsync());
        Assert.Equal(
            $"http://127.0.0.1:{_server.Port}",
            Assert.Single(resp.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Equal(
            "same-origin",
            Assert.Single(resp.Headers.GetValues("Cross-Origin-Resource-Policy")));
    }

    [Fact]
    public async Task LocalhostOrigin_IsEchoedInCorsHeader()
    {
        var localhostOrigin = $"http://localhost:{_server.Port}";
        using var req = new HttpRequestMessage(HttpMethod.Get, "/health");
        req.Headers.Add("Origin", localhostOrigin);

        using var resp = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.Equal(
            localhostOrigin,
            Assert.Single(resp.Headers.GetValues("Access-Control-Allow-Origin")));
    }

    [Fact]
    public async Task AppInfoEndpoint_ReturnsNameAndVersion()
    {
        using var resp = await _client.GetAsync("/app-info");

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        Assert.Equal("JustX", doc.RootElement.GetProperty("name").GetString());
        Assert.False(string.IsNullOrWhiteSpace(doc.RootElement.GetProperty("version").GetString()));
    }

    [Fact]
    public async Task ServeStatic_ServesIndexAndBlocksSiblingPrefixBypass()
    {
        using var rootResp = await _client.GetAsync("/");
        Assert.Equal(HttpStatusCode.OK, rootResp.StatusCode);
        Assert.Contains("JustX", await rootResp.Content.ReadAsStringAsync());

        Assert.Null(_server.ResolveStaticPath("/../wwwroot_secret/secret.txt"));

        using var traversalResp = await _client.GetAsync("/%2e%2e/wwwroot_secret/secret.txt");
        Assert.Equal(HttpStatusCode.NotFound, traversalResp.StatusCode);

        using var missingResp = await _client.GetAsync("/missing-file.js");
        Assert.Equal(HttpStatusCode.NotFound, missingResp.StatusCode);
    }

    [Theory]
    [InlineData("/img?url=file:///C:/Windows/win.ini")]
    [InlineData("/sub?url=javascript:alert(1)")]
    [InlineData("/hls?url=ftp://example.com/playlist.m3u8")]
    [InlineData("/stream?url=")]
    public async Task ProxyEndpoints_RejectNonHttpUrlsWithBadRequest(string path)
    {
        using var resp = await _client.GetAsync(path);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public void RewritePlaylist_RewritesSegmentsAndUriAttributes()
    {
        const string playlist = """
            #EXTM3U
            #EXT-X-VERSION:3
            #EXT-X-KEY:METHOD=AES-128,URI="keys/key.bin"
            #EXT-X-MAP:URI="init.mp4"
            #EXTINF:6.0,
            seg-001.ts
            #EXTINF:6.0,
            https://cdn.example.net/hls/seg-002.ts?token=abc
            """;

        var baseUri = new Uri("https://stream.example.org/video/master.m3u8");
        var rewritten = _server.RewritePlaylist(
            playlist,
            baseUri,
            "https://player.example.org/",
            "https://player.example.org");

        Assert.Contains(
            "URI=\"/hls?url=https%3A%2F%2Fstream.example.org%2Fvideo%2Fkeys%2Fkey.bin&ref=https%3A%2F%2Fplayer.example.org%2F&origin=https%3A%2F%2Fplayer.example.org\"",
            rewritten);
        Assert.Contains(
            "URI=\"/hls?url=https%3A%2F%2Fstream.example.org%2Fvideo%2Finit.mp4&ref=https%3A%2F%2Fplayer.example.org%2F&origin=https%3A%2F%2Fplayer.example.org\"",
            rewritten);
        Assert.Contains(
            "/hls?url=https%3A%2F%2Fstream.example.org%2Fvideo%2Fseg-001.ts&ref=https%3A%2F%2Fplayer.example.org%2F&origin=https%3A%2F%2Fplayer.example.org",
            rewritten);
        Assert.Contains(
            "/hls?url=https%3A%2F%2Fcdn.example.net%2Fhls%2Fseg-002.ts%3Ftoken%3Dabc&ref=https%3A%2F%2Fplayer.example.org%2F&origin=https%3A%2F%2Fplayer.example.org",
            rewritten);
    }

    [Theory]
    [InlineData("https://cdn.example.com/poster.webp?exp=12345&sig=xyz", ".webp")]
    [InlineData("https://cdn.example.com/poster.png", ".png")]
    [InlineData("not-a-uri/image.jpg", ".jpg")]
    [InlineData(null, "")]
    public void ExtensionFromUrl_IgnoresQueryStrings(string? url, string expected)
    {
        Assert.Equal(expected, LocalServer.ExtensionFromUrl(url));
    }
}
