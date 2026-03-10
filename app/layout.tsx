import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import MetaPixel from '@/components/MetaPixel';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

const inter = Inter({
    subsets: ['latin'],
    variable: '--font-inter',
    display: 'swap',
});

export const metadata: Metadata = {
    title: "Protect What You've Built | Meta Coast Financial",
    description: "Grow it smarter. A quick strategy call to see how a tax-advantaged structure could be built right around your numbers.",
    openGraph: {
        title: "Protect What You've Built | Meta Coast Financial",
        description: "Grow it smarter. A quick strategy call to see how a tax-advantaged structure could be built right around your numbers.",
        siteName: 'Meta Coast Financial',
        locale: 'en_US',
        type: 'website',
    },
    robots: { index: false, follow: false }, // set to index:true when live
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" className={inter.variable}>
            <body>
                <MetaPixel />
                {children}
                <Analytics />
                <SpeedInsights />
            </body>
        </html>
    );
}
