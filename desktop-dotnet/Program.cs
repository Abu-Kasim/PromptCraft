using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace PromptCraft.App;

internal static class Program
{
    private static readonly Assembly AssetAssembly = typeof(Program).Assembly;
    private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".html"] = "text/html; charset=utf-8",
        [".css"] = "text/css; charset=utf-8",
        [".js"] = "application/javascript; charset=utf-8",
        [".json"] = "application/json; charset=utf-8",
        [".svg"] = "image/svg+xml",
        [".png"] = "image/png",
        [".ico"] = "image/x-icon",
    };

    [STAThread]
    private static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();

        int requestedPort = ParsePort(args);
        TcpListener? listener = null;
        try
        {
            listener = new TcpListener(IPAddress.Loopback, requestedPort);
            listener.Start();
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"تعذّر بدء الخادم المحلي:\n{ex.Message}",
                "PromptCraft",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return 1;
        }

        int actualPort = ((IPEndPoint)listener.LocalEndpoint).Port;
        string url = $"http://127.0.0.1:{actualPort}/index.html";

        var cts = new CancellationTokenSource();
        _ = Task.Run(() => AcceptLoop(listener, cts.Token));

        try
        {
            using var form = new MainForm(url);
            Application.Run(form);
        }
        finally
        {
            cts.Cancel();
            try { listener.Stop(); } catch { }
        }

        return 0;
    }

    private static async Task AcceptLoop(TcpListener listener, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            TcpClient client;
            try
            {
                client = await listener.AcceptTcpClientAsync(ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (ObjectDisposedException)
            {
                break;
            }
            catch
            {
                if (ct.IsCancellationRequested) break;
                continue;
            }

            _ = Task.Run(() => HandleClient(client), CancellationToken.None);
        }
    }

    private static int ParsePort(string[] args)
    {
        for (int i = 0; i < args.Length; i++)
        {
            if (args[i] == "--port" && i + 1 < args.Length && int.TryParse(args[i + 1], out int p) && p >= 0 && p <= 65535)
                return p;
            if (args[i].StartsWith("--port=", StringComparison.Ordinal) &&
                int.TryParse(args[i]["--port=".Length..], out int p2) && p2 >= 0 && p2 <= 65535)
                return p2;
        }
        return 0;
    }

    private static void HandleClient(TcpClient client)
    {
        using (client)
        using (NetworkStream stream = client.GetStream())
        {
            client.ReceiveTimeout = 5000;
            client.SendTimeout = 5000;

            byte[] buffer = new byte[8192];
            int n;
            try { n = stream.Read(buffer, 0, buffer.Length); }
            catch { return; }
            if (n <= 0) return;

            string request = Encoding.UTF8.GetString(buffer, 0, n);
            string firstLine = request.Split('\n')[0].Trim();
            string[] parts = firstLine.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            string method = parts.Length > 0 ? parts[0] : "";
            string rawPath = parts.Length > 1 ? parts[1] : "/";

            if (method != "GET" && method != "HEAD")
            {
                WriteResponse(stream, "405 Method Not Allowed", "text/plain; charset=utf-8", "Method Not Allowed"u8.ToArray(), method == "HEAD");
                return;
            }

            string? path = SanitizePath(rawPath);
            if (path is null)
            {
                WriteResponse(stream, "400 Bad Request", "text/plain; charset=utf-8", "Bad Request"u8.ToArray(), method == "HEAD");
                return;
            }

            string lookup = path == "/" ? "index.html" : path.TrimStart('/');
            byte[]? body = ReadAsset(lookup);
            if (body is null)
            {
                WriteResponse(stream, "404 Not Found", "text/plain; charset=utf-8", "404 Not Found"u8.ToArray(), method == "HEAD");
                return;
            }

            WriteResponse(stream, "200 OK", ContentTypeFor(lookup), body, method == "HEAD");
        }
    }

    private static byte[]? ReadAsset(string name)
    {
        using Stream? s = AssetAssembly.GetManifestResourceStream(name);
        if (s is null) return null;
        using var ms = new MemoryStream();
        s.CopyTo(ms);
        return ms.ToArray();
    }

    private static string ContentTypeFor(string path)
    {
        string ext = Path.GetExtension(path);
        return ContentTypes.TryGetValue(ext, out var ct) ? ct : "application/octet-stream";
    }

    private static string? SanitizePath(string rawPath)
    {
        string pathOnly = rawPath.Split('?')[0];
        string decoded;
        try { decoded = Uri.UnescapeDataString(pathOnly); }
        catch { return null; }

        if (!decoded.StartsWith('/')) return null;
        if (decoded.Contains('\\')) return null;

        var segments = new List<string>();
        foreach (string seg in decoded.Split('/', StringSplitOptions.RemoveEmptyEntries))
        {
            if (seg == ".") continue;
            if (seg == "..")
            {
                if (segments.Count == 0) return null;
                segments.RemoveAt(segments.Count - 1);
                continue;
            }
            segments.Add(seg);
        }

        return "/" + string.Join("/", segments);
    }

    private static void WriteResponse(NetworkStream stream, string status, string contentType, byte[] body, bool headOnly)
    {
        string header = $"HTTP/1.1 {status}\r\n" +
                        $"Content-Type: {contentType}\r\n" +
                        $"Content-Length: {body.Length}\r\n" +
                        "Cache-Control: no-store\r\n" +
                        "X-Content-Type-Options: nosniff\r\n" +
                        "Connection: close\r\n\r\n";
        byte[] headerBytes = Encoding.ASCII.GetBytes(header);
        stream.Write(headerBytes, 0, headerBytes.Length);
        if (!headOnly) stream.Write(body, 0, body.Length);
        stream.Flush();
    }

    private sealed class MainForm : Form
    {
        private readonly WebView2 _webView = new();
        private readonly string _url;

        public MainForm(string url)
        {
            _url = url;
            Text = "PromptCraft";
            Width = 1280;
            Height = 820;
            MinimumSize = new Size(900, 600);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(11, 15, 20);
            TryLoadIcon();

            _webView.Dock = DockStyle.Fill;
            _webView.DefaultBackgroundColor = Color.FromArgb(11, 15, 20);
            Controls.Add(_webView);

            Load += OnLoadAsync;
        }

        private void TryLoadIcon()
        {
            try
            {
                using Stream? s = AssetAssembly.GetManifestResourceStream("app.ico");
                if (s is not null)
                {
                    Icon = new Icon(s);
                }
            }
            catch
            {
                // تجاهل فشل تحميل الأيقونة، التطبيق يعمل بدونها.
            }
        }

        private async void OnLoadAsync(object? sender, EventArgs e)
        {
            try
            {
                await _webView.EnsureCoreWebView2Async();
                _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
                _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
                _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
                _webView.CoreWebView2.Settings.IsZoomControlEnabled = true;
                _webView.CoreWebView2.Navigate(_url);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                MessageBox.Show(
                    "WebView2 Runtime غير مثبت.\nثبّته من: https://go.microsoft.com/fwlink/p/?LinkId=2124703",
                    "PromptCraft",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    $"تعذّر تهيئة نافذة التطبيق:\n{ex.Message}",
                    "PromptCraft",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Close();
            }
        }
    }
}
