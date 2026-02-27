'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface CalendlyWidgetProps {
    url: string;
    prefill?: {
        name?: string;
        email?: string;
        phone?: string;
    };
}

function buildCalendlyUrl(base: string, prefill: CalendlyWidgetProps['prefill'] = {}) {
    if (!base) return '';
    const params = new URLSearchParams();
    if (prefill.name) params.set('name', prefill.name);
    if (prefill.email) params.set('email', prefill.email);
    params.set('hide_gdpr_banner', '1');
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
}

function CalendlyEmbed({ widgetUrl }: { widgetUrl: string }) {
    return (
        <div
            className="calendly-inline-widget w-full"
            data-url={widgetUrl}
            style={{ minWidth: '320px', height: '710px' }}
        />
    );
}

export default function CalendlyWidget({ url, prefill = {} }: CalendlyWidgetProps) {
    const router = useRouter();
    const [isMobile, setIsMobile] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const scriptLoaded = useRef(false);

    // Detect mobile breakpoint
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 640);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    // Load Calendly embed script once
    useEffect(() => {
        if (scriptLoaded.current) return;
        const existing = document.getElementById('calendly-script');
        if (existing) {
            scriptLoaded.current = true;
            return;
        }
        const script = document.createElement('script');
        script.id = 'calendly-script';
        script.src = 'https://assets.calendly.com/assets/external/widget.js';
        script.async = true;
        script.onload = () => { scriptLoaded.current = true; };
        document.head.appendChild(script);
    }, []);

    // Listen for Calendly postMessage → redirect to /thank-you
    const handleMessage = useCallback(
        (e: MessageEvent) => {
            if (e.origin !== 'https://calendly.com') return;
            const event = e.data?.event;
            if (event === 'calendly.event_scheduled') {
                router.push('/thank-you');
            }
        },
        [router]
    );

    useEffect(() => {
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [handleMessage]);

    // Lock body scroll when modal is open
    useEffect(() => {
        if (isMobile) {
            document.body.style.overflow = modalOpen ? 'hidden' : '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [modalOpen, isMobile]);

    const widgetUrl = buildCalendlyUrl(url, prefill);

    if (!url) {
        return (
            <div className="text-center py-10 text-brand-muted text-sm">
                Calendly URL not configured. Set <code className="bg-brand-light px-1 rounded">NEXT_PUBLIC_CALENDLY_URL</code> in your environment.
            </div>
        );
    }

    /* ----- MOBILE: button → fullscreen modal ----- */
    if (isMobile) {
        return (
            <>
                <button
                    onClick={() => setModalOpen(true)}
                    className="btn-primary w-full text-base py-4"
                    id="calendly-mobile-open"
                    type="button"
                >
                    Choose a Time That Works
                </button>

                {modalOpen && (
                    <div className="fixed inset-0 z-[300] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Schedule a call">
                        {/* Modal header */}
                        <div className="flex items-center justify-between px-4 py-3 border-b border-brand-border bg-brand-navy">
                            <span className="text-white font-semibold text-sm">Schedule Your Strategy Call</span>
                            <button
                                onClick={() => setModalOpen(false)}
                                className="text-white/70 hover:text-white p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                aria-label="Close calendar"
                                type="button"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        {/* Calendly inside modal */}
                        <div className="flex-1 overflow-auto -webkit-overflow-scrolling-touch">
                            <CalendlyEmbed widgetUrl={widgetUrl} />
                        </div>
                    </div>
                )}
            </>
        );
    }

    /* ----- DESKTOP: inline embed ----- */
    return (
        <div className="rounded-2xl overflow-hidden border border-brand-border shadow-sm bg-white">
            <CalendlyEmbed widgetUrl={widgetUrl} />
        </div>
    );
}
