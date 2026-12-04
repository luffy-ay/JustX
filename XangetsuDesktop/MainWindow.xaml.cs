using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using Microsoft.Web.WebView2.Core;
using System.Windows.Media.Animation;

namespace XangetsuDesktop;

public partial class MainWindow : Window
{
    private LocalServer? _server;
    private bool _isFullscreen;

    public MainWindow()
    {
        InitializeComponent();
        Loaded += OnLoaded;
        Closed += (_, _) => _server?.Dispose();
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        StartBootAnimation();
        try
        {
            var webRoot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
            _server = new LocalServer(webRoot);
            _server.Start();

            CoreWebView2Environment.GetAvailableBrowserVersionString();

            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "JustX", "WebView2");
            Directory.CreateDirectory(userData);

            var env = await CoreWebView2Environment.CreateAsync(null, userData);
            await Web.EnsureCoreWebView2Async(env);

            var settings = Web.CoreWebView2.Settings;
            settings.IsStatusBarEnabled = false;
            settings.AreDevToolsEnabled = true;
            settings.AreDefaultContextMenusEnabled = true;
            settings.AreBrowserAcceleratorKeysEnabled = true;
            settings.IsZoomControlEnabled = true;
            settings.IsSwipeNavigationEnabled = false;

            Web.CoreWebView2.NewWindowRequested += OnNewWindowRequested;
            Web.CoreWebView2.NavigationStarting += OnNavigationStarting;
            Web.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
            Web.CoreWebView2.ProcessFailed += (_, args) =>
                Debug.WriteLine($"WebView2 failed: {args.ProcessFailedKind}");

            Web.Source = new Uri(_server.BaseUrl);
            await HideSplashAsync();
        }
        catch (WebView2RuntimeNotFoundException)
        {
            var res = MessageBox.Show(
                this,
                "JustX requires the Microsoft Edge WebView2 Runtime to display its interface.\n\nWould you like to open the Microsoft WebView2 download page?",
                "JustX — WebView2 Runtime Missing",
                MessageBoxButton.YesNo,
                MessageBoxImage.Warning);
            if (res == MessageBoxResult.Yes)
                OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");
            Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "JustX could not start its local UI.\n\n" + ex.Message,
                "JustX", MessageBoxButton.OK, MessageBoxImage.Error);
            Close();
        }
    }

    private void StartBootAnimation()
    {
        BootMark.Opacity = 0;
        BootWord.Opacity = 0;
        BootSub.Opacity = 0;

        var ease = new QuadraticEase { EasingMode = EasingMode.EaseOut };
        var markScale = (System.Windows.Media.ScaleTransform)BootMark.RenderTransform;
        markScale.ScaleX = 0.82;
        markScale.ScaleY = 0.82;

        var markIn = new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(420))
        {
            EasingFunction = ease
        };
        BootMark.BeginAnimation(UIElement.OpacityProperty, markIn);

        var scaleIn = new DoubleAnimation(0.82, 1, TimeSpan.FromMilliseconds(520))
        {
            EasingFunction = ease
        };
        markScale.BeginAnimation(System.Windows.Media.ScaleTransform.ScaleXProperty, scaleIn);
        markScale.BeginAnimation(System.Windows.Media.ScaleTransform.ScaleYProperty, scaleIn);

        var wordIn = new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(300))
        {
            BeginTime = TimeSpan.FromMilliseconds(180),
            EasingFunction = ease
        };
        BootWord.BeginAnimation(UIElement.OpacityProperty, wordIn);

        var subIn = new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(300))
        {
            BeginTime = TimeSpan.FromMilliseconds(260),
            EasingFunction = ease
        };
        BootSub.BeginAnimation(UIElement.OpacityProperty, subIn);
    }

    private async Task HideSplashAsync()
    {
        await Task.Delay(120);
        var fade = new DoubleAnimation(1, 0, TimeSpan.FromMilliseconds(240))
        {
            EasingFunction = new QuadraticEase { EasingMode = EasingMode.EaseOut }
        };
        var storyboard = new Storyboard();
        Storyboard.SetTarget(fade, Splash);
        Storyboard.SetTargetProperty(fade, new System.Windows.PropertyPath(UIElement.OpacityProperty));
        storyboard.Children.Add(fade);
        storyboard.Completed += (_, _) => Splash.Visibility = Visibility.Collapsed;
        storyboard.Begin();
    }

    private void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        OpenExternal(e.Uri);
    }

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (_server is null) return;
        if (e.Uri.StartsWith(_server.BaseUrl, StringComparison.OrdinalIgnoreCase)) return;
        e.Cancel = true;
        OpenExternal(e.Uri);
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            var type = root.TryGetProperty("type", out var t) ? t.GetString() : null;
            switch (type)
            {
                case "fullscreen":
                    ToggleFullscreen();
                    break;
                case "exitFullscreen":
                    if (_isFullscreen) ToggleFullscreen();
                    break;
                case "openExternal":
                    if (root.TryGetProperty("url", out var url)) OpenExternal(url.GetString());
                    break;
            }
        }
        catch (Exception ex)
        {
            Debug.WriteLine("WebMessage error: " + ex);
        }
    }

    private void ToggleFullscreen()
    {
        if (_isFullscreen)
        {
            WindowStyle = WindowStyle.SingleBorderWindow;
            WindowState = WindowState.Normal;
            _isFullscreen = false;
        }
        else
        {
            WindowStyle = WindowStyle.None;
            WindowState = WindowState.Maximized;
            _isFullscreen = true;
        }
    }

    private static void OpenExternal(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return;
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) return;
        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) return;
        try
        {
            Process.Start(new ProcessStartInfo(uri.ToString()) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            Debug.WriteLine("OpenExternal failed: " + ex.Message);
        }
    }

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        TryEnableDarkTitleBar();
    }

    private void TryEnableDarkTitleBar()
    {
        try
        {
            var hwnd = new System.Windows.Interop.WindowInteropHelper(this).Handle;
            int enabled = 1;
            // DWMWA_USE_IMMERSIVE_DARK_MODE = 20 (19 on older Windows builds)
            if (DwmSetWindowAttribute(hwnd, 20, ref enabled, sizeof(int)) != 0)
                DwmSetWindowAttribute(hwnd, 19, ref enabled, sizeof(int));
        }
        catch { }
    }

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);
}
