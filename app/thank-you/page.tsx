'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveHours } from '@/hooks/useLiveHours';

declare global {
    interface Window {
        fbq: (...args: unknown[]) => void;
    }
}

export default function ThankYou() {
    const eventFiredRef = useRef(false);
    const { isLiveHours } = useLiveHours();

    // Modal states
    const [showModal, setShowModal] = useState(false);
    const [fallbackMsg, setFallbackMsg] = useState('');
    const [modalDismissed, setModalDismissed] = useState(false);

    useEffect(() => {
        // Guard against double-fire (StrictMode, re-renders, SPA nav)
        const storageKey = 'lp_booked_event_fired';
        const alreadyFired = sessionStorage.getItem(storageKey);

        if (alreadyFired || eventFiredRef.current) return;
        eventFiredRef.current = true;
        sessionStorage.setItem(storageKey, '1');

        if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
            const bookingEventId = 'booking_' + Date.now();
            window.fbq('track', 'Lead', { eventID: bookingEventId });
            window.fbq('trackCustom', 'LeadBooked');
        }
    }, []);

    // Smart Instant Connect Logic
    useEffect(() => {
        // If not live hours or they already dismissed it, do nothing
        if (!isLiveHours || modalDismissed) return;

        // Show modal after 5-7 seconds (using 6s)
        const showTimer = setTimeout(() => {
            setShowModal(true);
        }, 6000);

        return () => clearTimeout(showTimer);
    }, [isLiveHours, modalDismissed]);

    // Auto-close modal logic
    useEffect(() => {
        if (!showModal) return;

        // Auto close after 8-10 seconds of being open (using 9s)
        const waitTimer = setTimeout(() => {
            setShowModal(false);
            setModalDismissed(true);
            setFallbackMsg('All advisors may be assisting other clients at the moment. We’ll speak with you at your scheduled time.');
        }, 9000);

        return () => clearTimeout(waitTimer);
    }, [showModal]);

    function handleKeepTime() {
        setShowModal(false);
        setModalDismissed(true);
    }

    const steps = [
        {
            num: '1',
            title: 'Check your email',
            body: 'A calendar invite and confirmation email will arrive within a few minutes.',
        },
        {
            num: '2',
            title: 'Review the prep materials',
            body: 'Your advisor may send a short intake questionnaire. Completing it before the call saves time.',
        },
        {
            num: '3',
            title: 'Join the call',
            body: 'A licensed advisor will walk through whether a tax-advantaged structure fits your situation. No obligation.',
        },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-brand-navy via-brand-slate to-brand-blue flex flex-col">
            {/* Minimal header */}
            <header className="py-5 px-6">
                <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-md bg-white/10 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </div>
                    <span className="font-semibold text-white/90 text-sm">Meta Coast</span>
                </div>
            </header>

            <main className="flex-1 flex items-center justify-center px-4 py-16">
                <div className="max-w-lg w-full">
                    {/* Confirmation card */}
                    <div className="bg-white rounded-2xl shadow-2xl p-8 sm:p-10 mb-8">
                        <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6">
                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-brand-navy text-center mb-3">
                            Your call is booked.
                        </h1>
                        <p className="text-brand-muted text-center leading-relaxed">
                            Thank you for taking the time to reach out. A licensed advisor will speak with you at
                            your scheduled time to explore whether this strategy is appropriate for your situation.
                        </p>
                    </div>

                    {/* What happens next */}
                    <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20 p-8">
                        <h2 className="text-white font-bold text-lg mb-6">What happens next</h2>
                        <div className="space-y-6">
                            {steps.map((step) => (
                                <div key={step.num} className="flex items-start gap-4">
                                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-accent text-white text-sm font-bold
                                  flex items-center justify-center mt-0.5">
                                        {step.num}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-white text-sm">{step.title}</p>
                                        <p className="text-blue-200/70 text-sm leading-relaxed mt-0.5">{step.body}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="text-center mt-8">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2 text-blue-200/80 hover:text-white text-sm transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            Back to home
                        </Link>
                    </div>

                    <p className="text-center text-xs text-blue-200/40 mt-8 leading-relaxed">
                        This is not financial, tax, or legal advice. Eligibility varies. No guarantees implied.
                    </p>
                </div>
            </main>

            {/* Smart Instant Connect Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-navy/80 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 max-w-sm w-full text-center slide-up-animation">
                        <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-5">
                            <svg className="w-8 h-8 text-brand-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                            </svg>
                        </div>
                        <h2 className="text-xl font-bold text-brand-navy mb-3">
                            Would You Like to Speak With an Advisor Now Instead of Waiting?
                        </h2>

                        <div className="flex flex-col gap-3 mt-6">
                            <a
                                href="tel:+18000000000"
                                onClick={() => setShowModal(false)}
                                className="btn-primary w-full py-4 text-base shadow-lg shadow-brand-accent/20"
                            >
                                Connect Now
                            </a>
                            <button
                                onClick={handleKeepTime}
                                className="btn-outline w-full py-3 text-sm text-brand-slate border-brand-slate/20 hover:bg-brand-light"
                            >
                                Keep My Scheduled Time
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Fallback Message (if ignored) */}
            {fallbackMsg && (
                <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 bg-brand-navy text-white p-4 rounded-xl shadow-2xl border border-white/10 z-50 flex items-start gap-4 animate-in slide-in-from-bottom-5">
                    <svg className="w-6 h-6 text-blue-300 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div className="flex-1">
                        <p className="text-sm leading-relaxed">{fallbackMsg}</p>
                    </div>
                    <button onClick={() => setFallbackMsg('')} className="text-white/50 hover:text-white">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
}
