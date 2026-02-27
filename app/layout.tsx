import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import MetaPixel from '@/components/MetaPixel';

const inter = Inter({
    subsets: ['latin'],
    variable: '--font-inter',
    display: 'swap',
});

export const metadata: Metadata = {
    title: 'Tax-Advantaged Growth Strategy | Schedule a Strategy Call',
    description:
        'Discover a tax-advantaged capital strategy used by business owners and high earners. Schedule a short strategy call to see if it fits your goals.',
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
            </body>
        </html>
    );
}
