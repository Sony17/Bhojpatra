import { TestViewBanner } from "@/components/DataViewSwitch";
import type { Metadata, Viewport } from "next";
import { Open_Sans } from "next/font/google";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { ErrorDialogProvider, ToastProvider } from "@/components/ui";
import ScrollWatermark from "@/components/ScrollWatermark";
import ScrollToTop from "@/components/ScrollToTop";
import SiteLoader from "@/components/SiteLoader";
import PwaRegister from "@/components/PwaRegister";
import MotionProvider from "@/components/MotionProvider";
import InstallAppPrompt from "@/components/InstallAppPrompt";
import { brand } from "@/lib/design-tokens";
import { HomeContentSeed } from "@/lib/homeContent";
import { SiteContentSeed } from "@/lib/sitePages";
import { loadInitialContent } from "@/lib/initialContent";
import { SESSION_COOKIE } from "@/lib/cookieSign";
import {
  DEFAULT_TITLE,
  SITE_DESCRIPTION,
  SITE_URL,
  TITLE_TEMPLATE,
  baseOpenGraph,
} from "@/lib/siteMetadata";

/* The Bhojpatra brand uses exactly two typefaces (per the brand guidelines):
   - Open Sans          → primary UI / body font
   - Ananda Neptouch 2  → branding / display font (proprietary, self-hosted)
   No other fonts allowed. */
const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
});

/* Branding / display typeface — self-hosted Ananda Neptouch 2 (Regular).
   Path is relative to this file; the .ttf lives in /public. Open Sans is the
   swap/fallback face while it loads. */
const anandaNeptouch = localFont({
  src: "../../public/ananda-neptouch-2.regular.ttf",
  variable: "--font-brand-display",
  weight: "400",
  display: "swap",
  fallback: ["var(--font-open-sans)", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  // Makes og:image / twitter:image absolute on the live domain.
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: TITLE_TEMPLATE },
  description: SITE_DESCRIPTION,
  // The image comes from src/app/opengraph-image.tsx (or a route's own one).
  openGraph: { ...baseOpenGraph },
  // No `images` here: Next inherits twitter:image/title/description from OG.
  twitter: { card: "summary_large_image" },
  applicationName: "Bhojpatra",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bhojpatra",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/bhojpatra-icon.png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

/** PWA / mobile viewport — cover safe areas for notch devices. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: brand.red },
    { media: "(prefers-color-scheme: dark)", color: brand.black },
  ],
  colorScheme: "light dark",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Render the first paint in the visitor's saved language (mirrored to this
  // cookie by LanguageProvider) so pages don't flash English then Hindi.
  const cookieStore = await cookies();
  const cookieLang = cookieStore.get("bhojpatra-lang")?.value;
  const signedIn = cookieStore.has(SESSION_COOKIE);
  const initialLang = cookieLang === "hi" ? "hi" : "en";
  // Admin-edited CMS copy, so sections don't paint the seed defaults first and
  // swap to the stored text a second later. Null (DB down) → client refetches.
  const { home, site } = await loadInitialContent();
  let content = <>{children}</>;
  if (home) content = <HomeContentSeed initial={home}>{content}</HomeContentSeed>;
  if (site) content = <SiteContentSeed initial={site}>{content}</SiteContentSeed>;

  return (
    <html
      lang={initialLang}
      className={`${openSans.variable} ${anandaNeptouch.variable} h-full antialiased`}
      // The head script below may add `hero-seen` before hydration.
      suppressHydrationWarning
    >
      <head>
        {/* Chrome can fire `beforeinstallprompt` before React hydrates. Stash it
            (and cancel the browser's own mini-infobar) so InstallAppPrompt can
            show the branded card instead, whenever it mounts. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__bpInstallPrompt=e;});",
          }}
        />
        {/* Home hero entrance, tagged before first paint:
            - `hero-seen`: the full entrance plays once per session (Hero sets
              the flag on mount); later views get a quick fade.
            - `hero-hold`: the entrance waits, paused, under the brand splash
              and starts as SiteLoader fades out. The timeout releases it even
              if the client bundle never runs.
            - `splash-seen`: the brand splash shows on the first page load of
              a session only; later loads skip it (and the hold) entirely. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var d=document.documentElement,s=0;try{if(sessionStorage.getItem('bp-hero-seen'))d.classList.add('hero-seen');s=sessionStorage.getItem('bp-splash-seen')}catch(e){}if(s){d.classList.add('splash-seen');return}d.classList.add('hero-hold');setTimeout(function(){d.classList.remove('hero-hold')},2000)})();",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col overflow-x-hidden bg-bg text-ink">
        <MotionProvider>
        <LanguageProvider initialLang={initialLang} signedIn={signedIn}>
          <ToastProvider>
            <ErrorDialogProvider>
              <ScrollToTop />
              {/* Only in a browser that picked the Test data view. */}
              <TestViewBanner />
              {content}
              <ScrollWatermark />
            </ErrorDialogProvider>
          </ToastProvider>
          {/* Inside the provider — the prompt is bilingual. */}
          <InstallAppPrompt />
        </LanguageProvider>
        </MotionProvider>
        <SiteLoader />
        <PwaRegister />
      </body>
    </html>
  );
}
