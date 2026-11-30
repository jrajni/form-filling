import '@mantine/core/styles.css';
import './globals.css';

import { ColorSchemeScript, MantineProvider, mantineHtmlProps } from '@mantine/core';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: { default: 'PhysioResearch', template: '%s | PhysioResearch' },
  description: 'Headache diary for the PhysioResearch study.',
  icons: { apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = { themeColor: '#f5f7f6' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head><ColorSchemeScript forceColorScheme="light" /></head>
      <body>
        <MantineProvider forceColorScheme="light">
          <a className="skip-link" href="#main">Skip to content</a>
          <header className="site-header">
            <div className="frame header-content">
              <Link className="brand" href="/">PhysioResearch</Link>
            </div>
          </header>
          <main className="frame main-content" id="main">{children}</main>
        </MantineProvider>
      </body>
    </html>
  );
}
