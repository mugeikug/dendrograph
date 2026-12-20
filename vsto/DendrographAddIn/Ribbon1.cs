using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using Office = Microsoft.Office.Core;

namespace DendrographAddIn
{
    [ComVisible(true)]
    public class Ribbon1 : Office.IRibbonExtensibility
    {
        private Office.IRibbonUI _ribbon;

        private const string RibbonXml = @"<customUI xmlns=""http://schemas.microsoft.com/office/2009/07/customui"" onLoad=""OnLoad"" loadImage=""LoadImage"">
  <ribbon>
    <tabs>
      <tab id=""DendrographTab"" label=""Dendrograph"">
        <group id=""DendrographGroup"" label=""Dendrograph"">
          <button id=""DendrographButton"" label=""{0}"" size=""large""
                  image=""DendrographIcon"" onAction=""OnButtonClick"" />
        </group>
      </tab>
    </tabs>
  </ribbon>
</customUI>";

        public string GetCustomUI(string ribbonID)
        {
            // The ribbon is built before the web app loads, so it follows the display language
            // of Windows/Word rather than the app's own switch.
            bool japanese = System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ja";
            return string.Format(RibbonXml, japanese ? "樹形図を挿入" : "Insert Tree");
        }

        public void OnLoad(Office.IRibbonUI ribbonUI)
        {
            _ribbon = ribbonUI;
        }

        // A large ribbon button is 32 px at 100% scaling; Word scales whatever bitmap it
        // gets to the screen's scaling, so a lone 32 px icon looked blurry at 125-200%.
        // Hand over the smallest embedded size that is at least as big as needed.
        private static readonly int[] IconSizes = { 32, 64, 80 };

        public Bitmap LoadImage(string imageName)
        {
            if (imageName != "DendrographIcon") return null;
            float scale;
            using (var g = Graphics.FromHwnd(System.IntPtr.Zero))
            {
                scale = g.DpiX / 96f;
            }
            int wanted = (int)System.Math.Ceiling(32 * scale);
            int size = IconSizes[IconSizes.Length - 1];
            foreach (var s in IconSizes)
            {
                if (s >= wanted) { size = s; break; }
            }
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("DendrographAddIn.Resources.icon-" + size + ".png"))
            {
                if (stream == null) return null;
                // Copy, so the bitmap doesn't depend on the stream after it's disposed.
                using (var decoded = new Bitmap(stream))
                {
                    return new Bitmap(decoded);
                }
            }
        }

        public void OnButtonClick(Office.IRibbonControl control)
        {
            var pane = ThisAddIn.TaskPane;
            if (pane != null)
            {
                pane.Visible = !pane.Visible;
            }
        }
    }
}
