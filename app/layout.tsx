import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

const inter = Inter({
    subsets: ['latin'],
    variable: '--font-inter',
    display: 'swap',
});

export const metadata: Metadata = {
    title: "Meta Coast Financial | Life Insurance Brokerage",
    description: "Meta Coast Financial is a life insurance brokerage specializing in policy reviews, IUL, term, and final expense, powered by a high-performance inbound system for clients and agents.",
    openGraph: {
        title: "Meta Coast Financial | Life Insurance Brokerage",
        description: "Meta Coast Financial is a life insurance brokerage specializing in policy reviews, IUL, term, and final expense, powered by a high-performance inbound system for clients and agents.",
        siteName: 'Meta Coast Financial',
        locale: 'en_US',
        type: 'website',
    },
    robots: { index: false, follow: false }, // set to index:true when live
};

import { Providers } from './providers';
import { Toaster } from 'react-hot-toast';

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" className={inter.variable}>
            <body>
                <Providers>
                    {children}
                </Providers>
                <Toaster position="top-right" />
                <Analytics />
                <SpeedInsights />
            </body>
        </html>
    );
}
