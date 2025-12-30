import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Ontario Grid Intelligence | HP-HMI Cockpit',
  description: 'High-Performance Situational Awareness Cockpit for Ontario Electricity Grid Operations',
  keywords: ['Ontario', 'Grid', 'IESO', 'Energy', 'HMI', 'Cockpit', 'Global Adjustment'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="bg-cockpit-bg text-hmi-primary min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
