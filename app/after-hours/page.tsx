'use client';

import { useRef, useState } from 'react';
import CalendlyWidget from '@/components/CalendlyWidget';
import LeadForm from '@/components/LeadForm';

export default function AfterHoursPage() {
    const calendarRef = useRef<HTMLDivElement>(null);
    const calendlyUrl = process.env.NEXT_PUBLIC_CALENDLY_URL || '';
    const [submitted, setSubmitted] = useState(false);
    const [prefill, setPrefill] = useState<{ name?: string; email?: string }>({});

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
                    {submitted
                        ? 'Choose a time below to secure your call back.'
                        : 'Secure your place in line and book your call back time below.'
                    }
                </p>

                {!submitted ? (
                    <div className="text-left mt-8">
                        <LeadForm
                            onSuccess={(prefillData) => {
                                setSubmitted(true);
                                setPrefill(prefillData);
                                setTimeout(() => {
                                    calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                }, 250);
                            }}
                        />
                    </div>
                ) : (
                    <div className="mt-8">
                        <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                            <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h3 className="text-xl font-bold mb-2">Got it! You are on the list.</h3>
                        <p className="text-sm text-brand-muted font-medium mb-6">
                            Choose a time below, and we’ll confirm your call back immediately.
                        </p>
                        <button
                            onClick={() => calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            className="btn-primary"
                        >
                            Pick a Time
                        </button>
                    </div>
                )}
            </div>

            {submitted && (
                <div className="w-full max-w-3xl mt-12 bg-white rounded-2xl shadow-sm border border-brand-border p-4 sm:p-8" ref={calendarRef}>
                    <CalendlyWidget url={calendlyUrl} prefill={prefill} />
                </div>
            )}
        </div>
    );
}
