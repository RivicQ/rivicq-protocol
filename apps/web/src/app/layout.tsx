import type { Metadata } from 'next';
import { Figtree, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/shell/AppShell';
import { Footer } from '@/components/shell/Footer';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

const sans = Figtree({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: 'RivicQ Protocol — Privacy-Preserving Verification Infrastructure',
    template: '%s · RivicQ Protocol',
  },
  description:
    'RivicQ Protocol is a privacy-preserving cryptographic verification platform: zero-knowledge proofs, cryptographic commitments, Merkle verification, selective disclosure credentials, and a versioned verification API.',
  applicationName: 'RivicQ Protocol',
  icons: { icon: '/brand/rivicq-logo.svg' },
  openGraph: {
    title: 'RivicQ Protocol',
    description: 'Privacy-preserving verification infrastructure for the quantum era.',
    type: 'website',
  },
  robots: { index: true, follow: true },
};

const themeBootstrap = `(function(){try{var s=localStorage.getItem('rivicq.theme');var t=s==='light'||s==='dark'?s:(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;var m=localStorage.getItem('rivicq.reduceMotion');var r=m==='1'||(m!=='0'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);document.documentElement.dataset.reduceMotion=r?'true':'false';}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className={`${sans.variable} ${mono.variable} min-h-screen antialiased`}>
        <a href="#main" className="skip-link">Skip to content</a>
        <div className="page-glow" aria-hidden="true" />
        <AppShell footer={<Footer />} homeNav={<MarketingNav />} homeFooter={<MarketingFooter />}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
