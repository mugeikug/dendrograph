using System;
using System.Diagnostics;
using System.IO;
using Microsoft.Web.WebView2.Core;

namespace DendrographAddIn
{
    /// <summary>
    /// Opens links that ask for a new window (the guides) in the user's own browser. The
    /// guides ship with the add-in, so they are opened as local files and work offline.
    /// </summary>
    internal static class GuideLinks
    {
        public static void Attach(CoreWebView2 webView, string webAppFolder)
        {
            webView.NewWindowRequested += (sender, e) =>
            {
                e.Handled = true;
                string target = Resolve(e.Uri, webAppFolder);
                if (target == null) return;
                try
                {
                    Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
                }
                catch
                {
                    // No program is registered for web pages -- nothing useful to do.
                }
            };
        }

        /// <summary>The file or address to open, or null if it isn't one we open. Only web
        /// addresses and the add-in's own .html files ever reach the shell.</summary>
        internal static string Resolve(string address, string webAppFolder)
        {
            if (!Uri.TryCreate(address, UriKind.Absolute, out var uri)) return null;
            if (uri.Scheme != Uri.UriSchemeHttps) return null;
            if (uri.Host != "dendrograph.local") return uri.AbsoluteUri;
            string file = Path.Combine(webAppFolder, Path.GetFileName(uri.LocalPath));
            return file.EndsWith(".html", StringComparison.OrdinalIgnoreCase) && File.Exists(file) ? file : null;
        }
    }
}
