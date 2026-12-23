using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("时迹")]
[assembly: AssemblyDescription("本机时间记录应用")]
[assembly: AssemblyCompany("Study Atlas")]
[assembly: AssemblyProduct("时迹")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace ShiJi
{
    internal static class Launcher
    {
        private static readonly string Host = "127.0.0.1:" + Build.Port;
        private static readonly string Url = "http://" + Host + "/";
        private const string PingPath = "/__shiji/ping";
        private const int HeaderLimit = 16384;
        private const int ConnectionLimit = 16;
        private static readonly SemaphoreSlim Slots = new SemaphoreSlim(ConnectionLimit);
        private static readonly Stopwatch Clock = Stopwatch.StartNew();
        private static long lastUse;
        private static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            {".html", "text/html; charset=utf-8"},
            {".js", "text/javascript; charset=utf-8"},
            {".css", "text/css; charset=utf-8"},
            {".svg", "image/svg+xml"},
            {".png", "image/png"},
            {".ico", "image/x-icon"},
            {".webmanifest", "application/manifest+json; charset=utf-8"}
        };
        private static readonly Dictionary<string, string> Assets = new Dictionary<string, string>(StringComparer.Ordinal);

        private static void LoadIndex()
        {
            // All resources are embedded at build time. The endpoint never resolves
            // web paths to disk, regardless of the current working directory.
            foreach (string name in Assembly.GetExecutingAssembly().GetManifestResourceNames())
            {
                if (name.StartsWith("app/", StringComparison.Ordinal) && Mime.ContainsKey(Path.GetExtension(name)))
                    Assets.Add(name.Substring(3), name);
            }
            if (!Assets.ContainsKey("/index.html"))
                throw new InvalidDataException("内嵌页面缺失，请重新下载完整安装包。");
        }

        private static string Edge()
        {
            string[] roots = {Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
                              Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                              Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)};
            foreach (string root in roots)
            {
                if (string.IsNullOrEmpty(root)) continue;
                string path = Path.Combine(root, "Microsoft", "Edge", "Application", "msedge.exe");
                if (File.Exists(path)) return path;
            }
            throw new FileNotFoundException("没有找到 Microsoft Edge。请安装 Edge 后重新打开时迹。");
        }

        private static void OpenWindow()
        {
            // Use the normal signed-in profile, never an ephemeral profile.
            ProcessStartInfo start = new ProcessStartInfo(Edge(), "--app=" + Url);
            start.UseShellExecute = false;
            start.WorkingDirectory = Path.GetDirectoryName(start.FileName);
            using (Process child = Process.Start(start)) { }
        }

        private static bool Existing()
        {
            try
            {
                HttpWebRequest probe = (HttpWebRequest)WebRequest.Create(Url.TrimEnd('/') + PingPath);
                probe.Proxy = null;
                probe.KeepAlive = false;
                probe.AllowAutoRedirect = false;
                probe.Timeout = 1200;
                probe.ReadWriteTimeout = 1200;
                using (HttpWebResponse response = (HttpWebResponse)probe.GetResponse())
                    return response.StatusCode == HttpStatusCode.NoContent &&
                           response.Headers["X-Shiji-Build"] == Build.Digest;
            }
            catch (WebException) { return false; }
            catch (IOException) { return false; }
        }

        private static void Touch()
        {
            Interlocked.Exchange(ref lastUse, Clock.ElapsedMilliseconds);
        }

        [STAThread]
        private static int Main(string[] args)
        {
            if (args.Length == 1 && args[0] == "--probe") return Existing() ? 0 : 1;
            bool backgroundTest = args.Length == 1 && args[0] == "--serve";
            if (args.Length != 0 && !backgroundTest) return 2;
            TcpListener server = new TcpListener(IPAddress.Loopback, Build.Port);
            try
            {
                LoadIndex();
                server.ExclusiveAddressUse = true;
                try { server.Start(24); }
                catch (SocketException)
                {
                    if (!Existing())
                        throw new IOException("本机端口 " + Build.Port + " 正在使用。请关闭旧版时迹窗口，等待 3 分钟后重试。");
                    if (!backgroundTest) OpenWindow();
                    return 0;
                }
                Touch();
                if (!backgroundTest) OpenWindow();
                // Wait in the kernel rather than continuously polling for connections.
                while (true)
                {
                    long idle = Clock.ElapsedMilliseconds - Interlocked.Read(ref lastUse);
                    if (idle >= Build.IdleSeconds * 1000L) break;
                    int timeout = (int)Math.Min(30000000L, (Build.IdleSeconds * 1000L - idle) * 1000L);
                    if (!server.Server.Poll(timeout, SelectMode.SelectRead)) continue;
                    TcpClient client = server.AcceptTcpClient();
                    if (!Slots.Wait(0)) { client.Close(); continue; }
                    ThreadPool.QueueUserWorkItem(ServeOne, client);
                }
                return 0;
            }
            catch (Exception ex)
            {
                if (!backgroundTest)
                    MessageBox.Show("时迹未能打开。\r\n" + ex.Message, "时迹", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 1;
            }
            finally { server.Stop(); }
        }

        private static string Header(string status, string type, long length)
        {
            return "HTTP/1.1 " + status + "\r\n" +
                   "Connection: close\r\n" +
                   "Cache-Control: no-store\r\n" +
                   "Referrer-Policy: no-referrer\r\n" +
                   "X-Frame-Options: DENY\r\n" +
                   "X-Content-Type-Options: nosniff\r\n" +
                   "Cross-Origin-Resource-Policy: same-origin\r\n" +
                   "Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'\r\n" +
                   "X-Shiji-Build: " + Build.Digest + "\r\n" +
                   (length < 0 ? "" : "Content-Length: " + length + "\r\n") +
                   (type == null ? "" : "Content-Type: " + type + "\r\n") + "\r\n";
        }

        private static void WriteAscii(Stream output, string text)
        {
            byte[] bytes = Encoding.ASCII.GetBytes(text);
            output.Write(bytes, 0, bytes.Length);
        }

        private static string ReadHeaders(NetworkStream stream)
        {
            long until = Clock.ElapsedMilliseconds + 4500;
            byte[] bytes = new byte[HeaderLimit];
            int length = 0;
            while (length < HeaderLimit)
            {
                long remaining = until - Clock.ElapsedMilliseconds;
                if (remaining < 1) return null;
                stream.ReadTimeout = (int)remaining;
                int read = stream.Read(bytes, length, HeaderLimit - length);
                if (read <= 0) return null;
                int start = Math.Max(0, length - 3);
                length += read;
                for (int i = start; i <= length - 4; ++i)
                    if (bytes[i] == 13 && bytes[i+1] == 10 && bytes[i+2] == 13 && bytes[i+3] == 10)
                        return Encoding.ASCII.GetString(bytes, 0, i);
            }
            return null;
        }

        private static void ServeOne(object state)
        {
            try
            {
                using (TcpClient client = (TcpClient)state)
                using (NetworkStream io = client.GetStream())
                {
                    client.SendTimeout = 6000;
                    string raw = ReadHeaders(io);
                    if (raw == null) return;
                    string[] lines = raw.Split(new string[] {"\r\n"}, StringSplitOptions.None);
                    string[] request = lines[0].Split(' ');
                    if (request.Length != 3 || (request[2] != "HTTP/1.1" && request[2] != "HTTP/1.0"))
                    { WriteAscii(io, Header("400 Bad Request", null, 0)); return; }
                    bool head = request[0] == "HEAD";
                    if (request[0] != "GET" && !head)
                    { WriteAscii(io, Header("405 Method Not Allowed", null, 0)); return; }
                    int hosts = 0;
                    for (int i = 1; i < lines.Length; ++i)
                    {
                        int pos = lines[i].IndexOf(':');
                        if (pos <= 0 || char.IsWhiteSpace(lines[i][0]))
                        { WriteAscii(io, Header("400 Bad Request", null, 0)); return; }
                        string name = lines[i].Substring(0, pos).Trim();
                        string value = lines[i].Substring(pos+1).Trim();
                        if (name.Equals("Host", StringComparison.OrdinalIgnoreCase))
                        {
                            if (value != Host) { WriteAscii(io, Header("403 Forbidden", null, 0)); return; }
                            ++hosts;
                        }
                    }
                    if (hosts != 1) { WriteAscii(io, Header("403 Forbidden", null, 0)); return; }
                    string url = request[1].Split('?')[0];
                    if (url == PingPath)
                    {
                        Touch();
                        WriteAscii(io, Header("204 No Content", null, -1));
                        return;
                    }
                    if (url == "/") url = "/index.html";
                    string asset;
                    if (!Assets.TryGetValue(url, out asset))
                    { WriteAscii(io, Header("404 Not Found", null, 0)); return; }
                    using (Stream data = Assembly.GetExecutingAssembly().GetManifestResourceStream(asset))
                    {
                        Touch();
                        WriteAscii(io, Header("200 OK", Mime[Path.GetExtension(asset)], data.Length));
                        if (!head) data.CopyTo(io);
                    }
                }
            }
            catch (IOException) { }
            catch (SocketException) { }
            catch (ObjectDisposedException) { }
            finally { Slots.Release(); }
        }
    }
}
