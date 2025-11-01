import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Clearvest — India-First, Goal-Driven Investing & Financial Intelligence',
  description: 'A transparent, goal-first financial intelligence platform for retail investors in India. Deterministic planning, source-grounded education, and verified insights.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '32x32' },
    ],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
