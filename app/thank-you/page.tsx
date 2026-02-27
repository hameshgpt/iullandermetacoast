'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';

declare global {
    interface Window {
        fbq: (...args: unknown[]) => void;
    }
}

export default function ThankYou() {
    const eventFiredRef = useRef(false);

    useEffect(() => {
        // Guard against double-fire (StrictMode, re-renders, SPA nav)
        const storageKey = 'lp_booked_event_fired';
        const alreadyFired = sessionStorage.getItem(storageKey);

        if (alreadyFired || eventFiredRef.current) return;
        eventFiredRef.current = true;
        sessionStorage.setItem(storageKey, '1');

        if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
            window.fbq('trackCustom', 'Booked_Call');
            window.fbq('track', 'Schedule');
        }
    }, []);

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
        </div>
    );
}
