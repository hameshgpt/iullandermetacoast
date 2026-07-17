import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/react';
import Script from 'next/script';

const inter = Inter({
    subsets: ['latin'],
    variable: '--font-inter',
    display: 'swap',
});

const isSandbox = process.env.NEXT_PUBLIC_APP_ENV === 'sandbox';

export const metadata: Metadata = {
    title: isSandbox
        ? 'Life Republic CRM Sandbox'
        : 'Meta Coast Financial | Life Insurance Brokerage',
    description: isSandbox
        ? 'Isolated CRM sandbox for testing changes without affecting production.'
        : 'Meta Coast Financial is a life insurance brokerage specializing in policy reviews, IUL, term, and final expense, powered by a high-performance inbound system for clients and agents.',
    openGraph: {
        title: isSandbox
            ? 'Life Republic CRM Sandbox'
            : 'Meta Coast Financial | Life Insurance Brokerage',
        description: isSandbox
            ? 'Isolated CRM sandbox for testing changes without affecting production.'
            : 'Meta Coast Financial is a life insurance brokerage specializing in policy reviews, IUL, term, and final expense, powered by a high-performance inbound system for clients and agents.',
        siteName: isSandbox ? 'Life Republic CRM Sandbox' : 'Meta Coast Financial',
        locale: 'en_US',
        type: 'website',
    },
    robots: isSandbox
        ? { index: false, follow: false, nocache: true }
        : { index: true, follow: true },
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
                {!isSandbox && (
                    <Script
                        id="meta-pixel"
                        strategy="afterInteractive"
                        dangerouslySetInnerHTML={{
                            __html: `
                              !function(f,b,e,v,n,t,s)
                              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                              if(!f._fbq)f._fbq=n;
                              n.push=n;n.loaded=!0;n.version='2.0';
                              n.queue=[];
                              t=b.createElement(e);t.async=!0;
                              t.src=v;s=b.getElementsByTagName(e)[0];
                              s.parentNode.insertBefore(t,s)
                              }(window, document,'script',
                              'https://connect.facebook.net/en_US/fbevents.js');

                              var pixelId = '${process.env.NEXT_PUBLIC_META_PIXEL_ID || ''}';
                              if (pixelId) {
                                  fbq('init', pixelId);
                                  fbq('track', 'PageView');
                              }
                            `,
                        }}
                    />
                )}
                {isSandbox && (
                    <div className="sticky top-0 z-[100] bg-blue-600 px-4 py-2 text-center text-sm font-bold tracking-wide text-white shadow-lg">
                        LIFE REPUBLIC CRM SANDBOX — TEST DATA ONLY — NOT PRODUCTION
                    </div>
                )}
                <Providers>{children}</Providers>
                <Toaster
                    position="bottom-right"
                    toastOptions={{
                        className: '!bg-slate-900 !text-white !text-sm !font-bold !tracking-wide !shadow-xl !rounded-lg !px-4 !py-3 !border !border-slate-800',
                        success: {
                            iconTheme: { primary: '#10b981', secondary: '#0f172a' },
                        },
                        error: {
                            className: '!bg-rose-50 !text-rose-800 !border-rose-200 !shadow-lg',
                            iconTheme: { primary: '#e11d48', secondary: '#fff' },
                        },
                    }}
                />
                {!isSandbox && <Analytics />}
            </body>
        </html>
    );
}
