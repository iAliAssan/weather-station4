import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import { ViewportGuard } from "@/components/layout/viewport-guard";
import { getSettings } from "@/lib/services/settings";
import "./globals.css";

/**
 * Dastkhat — Persian/Latin UI typeface by Dastyar
 * (https://github.com/dastyar-io/dastkhat-font, SIL OFL 1.1).
 * The variable font file is bundled locally so the site never
 * depends on any external font CDN. Served via next/font/local
 * (self-hosted, preloaded, optimized).
 */
const dastkhat = localFont({
  src: "../../public/fonts/Dastkhat-Variable.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-dastkhat",
  preload: true,
  fallback: ["Tahoma", "sans-serif"],
});

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await getSettings();
    return {
      title: {
        default: `${settings.siteTitle} | ${settings.siteName}`,
        template: `%s | ${settings.siteName}`,
      },
      description: settings.siteDescription,
      applicationName: settings.siteName,
      icons: { icon: "/favicon.svg" },
      openGraph: {
        title: settings.siteTitle,
        description: settings.siteDescription,
        locale: "fa_IR",
        type: "website",
      },
    };
  } catch {
    return {
      title: "ایستگاه هواشناسی مهدی‌آباد",
      description: "هوای مهدی‌آباد، همیشه در دسترس شما.",
      icons: { icon: "/favicon.svg" },
    };
  }
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // App-like behaviour: no accidental pinch / double-tap zoom on
  // normal pages. (A future gallery lightbox zooms images itself
  // via CSS transforms, not browser zoom.)
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EAF2FA" },
    { media: "(prefers-color-scheme: dark)", color: "#060C18" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let accent = "coral";
  try {
    accent = (await getSettings()).accent;
  } catch {
    // database not reachable during build — default accent
  }
  return (
    <html
      lang="fa"
      dir="rtl"
      data-accent={accent}
      suppressHydrationWarning
    >
      <body
        className={`${dastkhat.variable} min-h-screen flex flex-col antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <ViewportGuard />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
