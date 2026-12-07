import Script from 'next/script';
import { Archivo, Caveat, Fraunces, Figtree, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const display = Fraunces({ subsets: ['latin'], axes: ['SOFT', 'opsz'], variable: '--font-display' });
const body = Figtree({ subsets: ['latin'], variable: '--font-body' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-mono' });
const hero = Archivo({ subsets: ['latin'], axes: ['wdth'], style: ['normal', 'italic'], variable: '--font-hero' });
const hand = Caveat({ subsets: ['latin'], weight: ['700'], variable: '--font-hand' });

import { SITE } from '@/lib/site';
const YEAR = new Date().getFullYear();
const DESCRIPTION = `YearInDiff is an unofficial GitHub Wrapped ${YEAR}. Replay your commits, streaks and top languages as a story, then share a free card. No login.`;

export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: `GitHub Wrapped ${YEAR}: your year in code · YearInDiff`, template: '%s · YearInDiff' },
  description: DESCRIPTION,
  applicationName: 'YearInDiff',
  keywords: ['GitHub wrapped', `GitHub wrapped ${YEAR}`, 'git wrapped', 'GitHub year in review', 'GitHub stats', 'developer year in review', 'contribution graph', 'GitHub unwrapped', 'GitHub recap', 'coding stats card'],
  category: 'technology',
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  openGraph: { type: 'website', siteName: 'YearInDiff', title: `YearInDiff: GitHub Wrapped ${YEAR}`, description: DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image', title: `YearInDiff: GitHub Wrapped ${YEAR}`, description: DESCRIPTION, creator: '@abyvarghese2000' },
  alternates: { canonical: '/' },
};

export const viewport = { themeColor: '#050505', colorScheme: 'dark light' };

// Set the theme before paint so there is no flash of the wrong theme.
const themeScript = `document.documentElement.dataset.theme = localStorage.getItem('theme') || 'dark';`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable} ${hero.variable} ${hand.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Umami analytics (self-hosted, no cookies). Off in local dev so test visits are not counted. */}
        {process.env.NODE_ENV === 'production' && (
          <script defer src="https://analytics.rankbid.online/script.js" data-website-id="69456166-3f51-4389-93e1-6acdd5995208" data-domains="gitwrapped.site,www.gitwrapped.site" />
        )}
      </head>
      <body>
        {children}
        {/* Minilytics: analytics and Dodo revenue attribution (sets ml_vid / ml_sid cookies). */}
        {process.env.NODE_ENV === 'production' && (
          <Script defer data-website-id="2x4k5g6e6s55686n" src="https://minilytics.trendingdevtools.online/js/script.js" strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
