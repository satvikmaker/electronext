import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppFrame } from '@/components/app-frame';
import { appConfig } from '../../app.config.ts';
import './globals.css';

export const metadata: Metadata = { title: appConfig.name };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
