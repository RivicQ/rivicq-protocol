import type { Metadata } from 'next';
import { Figtree, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { TopNav } from '@/components/shell/TopNav';
import { Footer } from '@/components/shell/Footer';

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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${mono.variable} min-h-screen antialiased`}>
        <a href="#main" className="skip-link">Skip to content</a>
        <div className="page-glow" aria-hidden="true" />
        <TopNav />
        <main id="main" className="relative z-10">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
