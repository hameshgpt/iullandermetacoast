'use client';

import { useRef } from 'react';
import CalendlyWidget from '@/components/CalendlyWidget';

export default function AfterHoursPage() {
    const calendarRef = useRef<HTMLDivElement>(null);
    const calendlyUrl = process.env.NEXT_PUBLIC_CALENDLY_URL || '';

    function scrollTo(ref: React.RefObject<HTMLDivElement>) {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    return (
        <div className="min-h-screen bg-brand-light pb-20 sm:pb-0 flex flex-col items-center justify-center p-4 pt-12 sm:pt-24">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-sm border border-brand-border p-8 sm:p-12 text-center">
                <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-6">
                    <svg className="w-8 h-8 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold mb-4 text-brand-navy">
                    Our Advisors Are Currently Assisting Other Clients
                </h1>

                <p className="text-brand-muted text-lg mb-8 leading-relaxed max-w-lg mx-auto">
                    We’re available Monday–Saturday from 8am–9pm.<br className="hidden sm:block" />
                    Would you like us to call you back at a convenient time?
                </p>

                <div className="flex flex-col gap-4 max-w-md mx-auto mb-6">
                    <button
                        onClick={() => scrollTo(calendarRef)}
                        className="btn-primary w-full text-lg py-4 font-bold"
                    >
                        Schedule a Call Back
                    </button>
                    <button
                        onClick={() => scrollTo(calendarRef)}
                        className="btn-outline w-full py-4 bg-white"
                    >
                        Book a 20-Minute Strategy Review
                    </button>
                </div>

                <p className="text-sm text-brand-slate font-medium">
                    We’ll confirm your time immediately.
                </p>
            </div>

            <div className="w-full max-w-3xl mt-12" ref={calendarRef}>
                <CalendlyWidget url={calendlyUrl} />
            </div>
        </div>
    );
}
