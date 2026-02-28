'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import CalendlyWidget from '@/components/CalendlyWidget';
import { useLiveHours } from '@/hooks/useLiveHours';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface FormData {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    state: string;
    employment_status: string;
    income_range: string;
    goal: string;
    time_horizon: string;
    tcpa: boolean;
}

interface UTMs {
    utm_source?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
    fbclid?: string;
}

type Step1Errors = Partial<Record<'first_name' | 'last_name' | 'email' | 'phone', string>>;
type Step2Errors = Partial<Record<'state' | 'employment_status' | 'income_range' | 'goal' | 'time_horizon' | 'tcpa', string>>;

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const US_STATES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA',
    'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT',
    'VA', 'WA', 'WV', 'WI', 'WY',
];

const EMPLOYMENT_OPTIONS = [
    { value: '', label: 'Select one...' },
    { value: 'self_employed', label: 'Self-Employed / Business Owner' },
    { value: 'trades', label: 'Skilled Trades / Contractor' },
    { value: 'w2_employee', label: 'W-2 Employee' },
    { value: 'professional', label: 'Licensed Professional (Doctor, Lawyer, etc.)' },
    { value: 'other', label: 'Other' },
];

const INCOME_OPTIONS = [
    { value: '', label: 'Select range...' },
    { value: '75k_100k', label: '$75,000 – $100,000' },
    { value: '100k_150k', label: '$100,000 – $150,000' },
    { value: '150k_250k', label: '$150,000 – $250,000' },
    { value: '250k_500k', label: '$250,000 – $500,000' },
    { value: '500k_plus', label: '$500,000+' },
];

const GOAL_OPTIONS = [
    { value: '', label: 'Select primary goal...' },
    { value: 'tax_reduction', label: 'Reduce my current tax burden' },
    { value: 'retirement_supplement', label: 'Supplement retirement savings' },
    { value: 'cash_reserve', label: 'Build accessible cash reserves' },
    { value: 'wealth_transfer', label: 'Long-term wealth transfer' },
    { value: 'business_planning', label: 'Business continuity / key-person planning' },
];

const TIME_HORIZON_OPTIONS = [
    { value: '', label: 'Select timeframe...' },
    { value: '1_3', label: '1 – 3 years' },
    { value: '3_7', label: '3 – 7 years' },
    { value: '7_plus', label: '7+ years' },
];

const HOW_IT_WORKS = [
    {
        step: '01',
        title: 'Strategy Call',
        body: 'We spend 20–30 minutes understanding your income, goals, and tax exposure. No pressure, no pitch deck.',
    },
    {
        step: '02',
        title: 'Custom Analysis',
        body: 'If there is a fit, we model a structure tailored to your situation — showing projected tax treatment and accumulation scenarios.',
    },
    {
        step: '03',
        title: 'Decision on Your Terms',
        body: 'You decide if you want to move forward. Eligibility is evaluated individually and not everyone qualifies.',
    },
];

const WHO_ITS_FOR = [
    'W-2 earners or business owners with consistent income above $75K/year',
    'People who feel over-exposed to market volatility inside their 401(k)',
    'Self-employed individuals without access to employer-sponsored retirement plans',
    'High earners who have maxed out traditional tax-deferred accounts',
];

const WHO_ITS_NOT_FOR = [
    'People who need access to all their savings within the next 12 months',
    'Anyone looking for a guaranteed return or risk-free investment',
    'Those already in or nearing retirement (65+)',
    'People with variable or unreliable income streams',
];

const FAQS = [
    {
        q: 'Is this a financial or tax advice service?',
        a: 'No. Information shared on this page and during a strategy call is for educational purposes only and does not constitute financial, tax, or legal advice. Consult your own advisors before making any decisions.',
    },
    {
        q: 'Does everyone who applies qualify?',
        a: 'No. Eligibility is evaluated individually based on income, health, and financial profile. There are no guarantees of qualification or specific outcomes.',
    },
    {
        q: 'Are there guaranteed returns?',
        a: 'No guaranteed returns are promised or implied. Results vary based on individual circumstances, product design, and performance.',
    },
    {
        q: 'What happens during the call?',
        a: 'A licensed advisor will ask about your income, tax situation, and long-term goals to determine whether a tax-advantaged structure may be appropriate.',
    },
    {
        q: 'Is my information kept private?',
        a: 'Yes. Your contact information is used solely to facilitate your strategy call and is never sold to third parties.',
    },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getUTMs(): UTMs {
    if (typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    return {
        utm_source: params.get('utm_source') || undefined,
        utm_campaign: params.get('utm_campaign') || undefined,
        utm_content: params.get('utm_content') || undefined,
        utm_term: params.get('utm_term') || undefined,
        fbclid: params.get('fbclid') || undefined,
    };
}

function scrollTo(id: string) {
    let el = document.getElementById(id);
    // If they try to go to booking but it's hidden (not submitted), drop them at the form
    if (!el && id === 'booking') {
        el = document.getElementById('prequal');
    }
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------
function TrustBadge({ text }: { text: string }) {
    return (
        <div className="flex items-center gap-2.5 text-sm text-blue-100/80">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
                <svg className="w-3 h-3 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
            </span>
            {text}
        </div>
    );
}

function FieldError({ msg }: { msg?: string }) {
    if (!msg) return null;
    return <p className="mt-1.5 text-xs text-red-500 font-medium">{msg}</p>;
}

function FAQItem({ q, a }: { q: string; a: string }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border-b border-brand-border last:border-0">
            <button
                onClick={() => setOpen(!open)}
                className="w-full flex justify-between items-center py-5 text-left gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded"
                aria-expanded={open}
            >
                <span className="font-medium text-brand-navy">{q}</span>
                <svg
                    className={`flex-shrink-0 w-5 h-5 text-brand-muted transition-transform ${open ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>
            {open && <p className="pb-5 text-brand-muted text-sm leading-relaxed">{a}</p>}
        </div>
    );
}

// Step indicator dots
function StepIndicator({ current, total }: { current: number; total: number }) {
    return (
        <div className="flex items-center justify-center gap-2 mb-6">
            {Array.from({ length: total }).map((_, i) => (
                <div
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${i < current ? 'w-6 bg-brand-accent' : i === current - 1 ? 'w-8 bg-brand-accent' : 'w-6 bg-brand-border'
                        }`}
                />
            ))}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function LandingPage() {
    const router = useRouter();
    const { isLiveHours, isInitialized } = useLiveHours();

    const EMPTY_FORM: FormData = {
        first_name: '', last_name: '', email: '', phone: '',
        state: '', employment_status: '', income_range: '',
        goal: '', time_horizon: '', tcpa: false,
    };

    const [formData, setFormData] = useState<FormData>(EMPTY_FORM);
    const [step, setStep] = useState<1 | 2>(1);
    const [step1Errors, setStep1Errors] = useState<Step1Errors>({});
    const [step2Errors, setStep2Errors] = useState<Step2Errors>({});
    const [submitting, setSubmitting] = useState(false);
    const [phoneChecking, setPhoneChecking] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [apiError, setApiError] = useState('');
    const [prefill, setPrefill] = useState<{ name?: string; email?: string }>({});
    const calendarRef = useRef<HTMLDivElement>(null);
    const calendlyUrl = process.env.NEXT_PUBLIC_CALENDLY_URL || '';

    // Restore from localStorage on mount
    useEffect(() => {
        try {
            const saved = localStorage.getItem('lp_lead');
            if (saved) {
                const parsed = JSON.parse(saved);
                setFormData((prev) => ({ ...prev, ...parsed }));
                if (parsed.email) {
                    setSubmitted(true);
                    setPrefill({ name: `${parsed.first_name} ${parsed.last_name}`, email: parsed.email });
                }
            }
        } catch { }
    }, []);

    // ---- Handlers ----
    function handlePrimaryCTA() {
        if (!isInitialized) return;
        if (isLiveHours) {
            window.location.href = 'tel:+18000000000';
        } else {
            router.push('/after-hours');
        }
    }

    function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            setFormData((prev) => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
        } else if (name === 'phone') {
            // Clear phone error when the user edits the field
            clearStep1Error('phone');
            setFormData((prev) => ({ ...prev, phone: formatPhone(value) }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    }

    // Clear field-level error on change
    function clearStep1Error(field: keyof Step1Errors) {
        setStep1Errors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    }
    function clearStep2Error(field: keyof Step2Errors) {
        setStep2Errors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    }

    // ---- Step 1 validation ----
    function validateStep1(): boolean {
        const errs: Step1Errors = {};
        if (!formData.first_name.trim()) errs.first_name = 'Required';
        if (!formData.last_name.trim()) errs.last_name = 'Required';
        if (!emailRe.test(formData.email)) errs.email = 'Enter a valid email address';
        const digits = formData.phone.replace(/\D/g, '');
        if (digits.length < 10) errs.phone = 'Enter a 10-digit US phone number';
        setStep1Errors(errs);
        return Object.keys(errs).length === 0;
    }

    // ---- Step 2 validation ----
    function validateStep2(): boolean {
        const errs: Step2Errors = {};
        if (!formData.state) errs.state = 'Required';
        if (!formData.employment_status) errs.employment_status = 'Required';
        if (!formData.income_range) errs.income_range = 'Required';
        if (!formData.goal) errs.goal = 'Required';
        if (!formData.time_horizon) errs.time_horizon = 'Required';
        if (!formData.tcpa) errs.tcpa = 'Please confirm your consent to continue';
        setStep2Errors(errs);
        return Object.keys(errs).length === 0;
    }

    async function handleNextStep(e: React.FormEvent) {
        e.preventDefault();
        if (!validateStep1()) return;

        // --- Server-side phone intelligence check ---
        setPhoneChecking(true);
        try {
            const res = await fetch('/api/phone-check', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: formData.phone, country: 'US' }),
            });
            const data = await res.json();

            if (res.ok && data.ok && data.blocked) {
                // Blocked — show inline error on phone field, do NOT advance
                setStep1Errors((prev) => ({
                    ...prev,
                    phone: 'Please enter a valid mobile number. VOIP or temporary numbers are not accepted.',
                }));
                setPhoneChecking(false);
                return;
            }
            // On any upstream error (non-ok HTTP) or unexpected shape → fail open
        } catch {
            // Network error → fail open, do not block the user
            console.warn('[phone-check] Could not reach validation API — proceeding.');
        }

        setPhoneChecking(false);
        setStep(2);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!validateStep2()) return;

        setSubmitting(true);
        setApiError('');

        const utms = getUTMs();
        const payload = { ...formData, ...utms, timestamp: new Date().toISOString() };

        try { localStorage.setItem('lp_lead', JSON.stringify(payload)); } catch { }

        try {
            const res = await fetch('/api/lead', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json();
            if (!json.ok) throw new Error(json.error || 'Submission failed');
        } catch (err) {
            setApiError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
            setSubmitting(false);
            return;
        }

        const fullName = `${formData.first_name} ${formData.last_name}`;
        setSubmitted(true);
        setPrefill({ name: fullName, email: formData.email });
        setSubmitting(false);

        setTimeout(() => {
            calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 250);
    }

    // ---- Render form by step ----
    function renderFormStep() {
        if (step === 1) {
            return (
                <form onSubmit={handleNextStep} noValidate className="space-y-5">
                    <StepIndicator current={1} total={2} />
                    <p className="text-xs text-brand-muted text-center mb-4">Step 1 of 2 — Contact information</p>

                    <div>
                        <label htmlFor="first_name" className="form-label">First Name *</label>
                        <input
                            id="first_name" name="first_name" type="text"
                            value={formData.first_name}
                            onChange={(e) => { handleChange(e); clearStep1Error('first_name'); }}
                            placeholder="Alex" className={`form-input ${step1Errors.first_name ? 'border-red-400 focus:ring-red-400' : ''}`}
                            autoComplete="given-name"
                        />
                        <FieldError msg={step1Errors.first_name} />
                    </div>

                    <div>
                        <label htmlFor="last_name" className="form-label">Last Name *</label>
                        <input
                            id="last_name" name="last_name" type="text"
                            value={formData.last_name}
                            onChange={(e) => { handleChange(e); clearStep1Error('last_name'); }}
                            placeholder="Smith" className={`form-input ${step1Errors.last_name ? 'border-red-400 focus:ring-red-400' : ''}`}
                            autoComplete="family-name"
                        />
                        <FieldError msg={step1Errors.last_name} />
                    </div>

                    <div>
                        <label htmlFor="email" className="form-label">Email Address *</label>
                        <input
                            id="email" name="email" type="email" inputMode="email"
                            value={formData.email}
                            onChange={(e) => { handleChange(e); clearStep1Error('email'); }}
                            placeholder="alex@example.com" className={`form-input ${step1Errors.email ? 'border-red-400 focus:ring-red-400' : ''}`}
                            autoComplete="email"
                        />
                        <FieldError msg={step1Errors.email} />
                    </div>

                    <div>
                        <label htmlFor="phone" className="form-label">Phone Number *</label>
                        <input
                            id="phone" name="phone" type="tel" inputMode="tel"
                            value={formData.phone}
                            onChange={(e) => { handleChange(e); clearStep1Error('phone'); }}
                            placeholder="(555) 000-0000" className={`form-input ${step1Errors.phone ? 'border-red-400 focus:ring-red-400' : ''}`}
                            autoComplete="tel-national"
                            maxLength={14}
                        />
                        <p className="mt-1.5 text-xs text-brand-muted leading-snug">
                            By providing your number, you consent to receive calls and texts from our licensed advisors. Msg &amp; data rates may apply. Opt out anytime.
                        </p>
                        <FieldError msg={step1Errors.phone} />
                    </div>

                    <button type="submit" disabled={phoneChecking} className="btn-primary w-full py-4 text-base disabled:opacity-60 disabled:cursor-not-allowed">
                        {phoneChecking ? 'Checking number...' : 'Continue'}
                        {!phoneChecking && (
                            <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        )}
                    </button>
                    <p className="text-center text-xs text-brand-muted">No obligation. Not financial advice.</p>
                </form>
            );
        }

        // Step 2
        return (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <StepIndicator current={2} total={2} />
                <div className="flex items-center gap-2 mb-1">
                    <button
                        type="button"
                        onClick={() => { setStep(1); setStep2Errors({}); }}
                        className="text-brand-muted hover:text-brand-navy text-sm flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back
                    </button>
                    <p className="text-xs text-brand-muted">Step 2 of 2 — Your situation</p>
                </div>

                <div>
                    <label htmlFor="state" className="form-label">State of Residence *</label>
                    <select
                        id="state" name="state"
                        value={formData.state}
                        onChange={(e) => { handleChange(e); clearStep2Error('state'); }}
                        className={`form-input ${step2Errors.state ? 'border-red-400 focus:ring-red-400' : ''}`}
                        autoComplete="address-level1"
                    >
                        <option value="">Select state...</option>
                        {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <FieldError msg={step2Errors.state} />
                </div>

                <div>
                    <label htmlFor="employment_status" className="form-label">Employment Status *</label>
                    <select
                        id="employment_status" name="employment_status"
                        value={formData.employment_status}
                        onChange={(e) => { handleChange(e); clearStep2Error('employment_status'); }}
                        className={`form-input ${step2Errors.employment_status ? 'border-red-400 focus:ring-red-400' : ''}`}
                    >
                        {EMPLOYMENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <FieldError msg={step2Errors.employment_status} />
                </div>

                <div>
                    <label htmlFor="income_range" className="form-label">Annual Income Range *</label>
                    <select
                        id="income_range" name="income_range"
                        value={formData.income_range}
                        onChange={(e) => { handleChange(e); clearStep2Error('income_range'); }}
                        className={`form-input ${step2Errors.income_range ? 'border-red-400 focus:ring-red-400' : ''}`}
                    >
                        {INCOME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <FieldError msg={step2Errors.income_range} />
                </div>

                <div>
                    <label htmlFor="goal" className="form-label">Primary Goal *</label>
                    <select
                        id="goal" name="goal"
                        value={formData.goal}
                        onChange={(e) => { handleChange(e); clearStep2Error('goal'); }}
                        className={`form-input ${step2Errors.goal ? 'border-red-400 focus:ring-red-400' : ''}`}
                    >
                        {GOAL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <FieldError msg={step2Errors.goal} />
                </div>

                <div>
                    <label htmlFor="time_horizon" className="form-label">Time Horizon *</label>
                    <select
                        id="time_horizon" name="time_horizon"
                        value={formData.time_horizon}
                        onChange={(e) => { handleChange(e); clearStep2Error('time_horizon'); }}
                        className={`form-input ${step2Errors.time_horizon ? 'border-red-400 focus:ring-red-400' : ''}`}
                    >
                        {TIME_HORIZON_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <FieldError msg={step2Errors.time_horizon} />
                </div>

                {/* TCPA */}
                <div className={`flex items-start gap-3 p-4 rounded-lg ${step2Errors.tcpa ? 'bg-red-50 border border-red-200' : 'bg-brand-light'}`}>
                    <input
                        id="tcpa" name="tcpa" type="checkbox"
                        checked={formData.tcpa}
                        onChange={(e) => { handleChange(e); clearStep2Error('tcpa'); }}
                        className="mt-0.5 w-4 h-4 rounded border-brand-border text-brand-accent focus:ring-brand-accent cursor-pointer flex-shrink-0"
                    />
                    <label htmlFor="tcpa" className="text-xs text-brand-muted leading-relaxed cursor-pointer">
                        I consent to be contacted by phone, text, or email by a licensed advisor about financial strategies.
                        This is not a commitment to purchase any product and I may withdraw consent at any time.
                    </label>
                </div>
                <FieldError msg={step2Errors.tcpa} />

                {apiError && (
                    <p className="text-red-600 text-sm font-medium bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                        {apiError}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full py-4 text-base disabled:opacity-60 disabled:cursor-not-allowed"
                    id="form-submit-btn"
                >
                    {submitting ? 'Submitting...' : 'Check My Eligibility'}
                </button>
                <p className="text-center text-xs text-brand-muted">Eligibility varies. No obligation.</p>
            </form>
        );
    }

    return (
        <>
            {/* ---------------------------------------------------------------- */}
            {/* Sticky Mobile CTA Bar                                            */}
            {/* ---------------------------------------------------------------- */}
            {!submitted && (
                <div className="fixed bottom-0 left-0 right-0 z-50 sm:hidden bg-white border-t border-brand-border p-4 shadow-[0_-8px_30px_-15px_rgba(0,0,0,0.2)]">
                    <button
                        onClick={handlePrimaryCTA}
                        className="btn-primary w-full text-base py-4 font-bold tracking-wide"
                        id="mobile-cta-book"
                    >
                        Speak With an Advisor Now
                    </button>
                </div>
            )}

            <div className="min-h-screen bg-white pb-20 sm:pb-0">
                {/* -------------------------------------------------------------- */}
                {/* Sticky Header                                                   */}
                {/* -------------------------------------------------------------- */}
                <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-brand-border">
                    <div className="section-container flex items-center justify-between h-16">
                        <div className="flex items-center gap-3">
                            <Image
                                src="/mcf_logo_final_transparent.png"
                                alt="Meta Coast Financial"
                                width={240}
                                height={64}
                                priority
                                className="h-16 w-auto drop-shadow-md"
                            />
                        </div>
                        <button
                            onClick={() => scrollTo('booking')}
                            className="btn-primary text-sm py-2.5 px-5 hidden sm:inline-flex"
                        >
                            Schedule a Call
                        </button>
                    </div>
                </header>

                {/* -------------------------------------------------------------- */}
                {/* Hero                                                            */}
                {/* -------------------------------------------------------------- */}
                <section className="bg-gradient-to-br from-brand-navy via-brand-slate to-brand-blue text-white pt-16 pb-24 sm:pt-28 sm:pb-32">
                    <div className="section-container">
                        <div className="max-w-3xl">
                            <h1 className="text-4xl sm:text-5xl lg:text-5xl font-extrabold leading-tight mb-5 text-white tracking-tight">
                                Protect What You&apos;ve Built. <br className="hidden sm:block" /> Grow It Smarter.
                            </h1>
                            <p className="text-lg sm:text-xl text-blue-100/90 leading-relaxed mb-10 max-w-2xl font-light">
                                A quick strategy call to see how this could be structured around your numbers.
                            </p>

                            <div className="flex flex-col gap-4 mb-10 sm:max-w-md">
                                <button
                                    onClick={handlePrimaryCTA}
                                    className="btn-primary w-full text-lg py-5 px-8 shadow-xl shadow-brand-accent/20 font-bold"
                                    id="hero-cta-call"
                                >
                                    Speak With an Advisor Now
                                </button>
                                <button
                                    onClick={() => scrollTo('booking')}
                                    className="btn-outline w-full border-white/30 text-white hover:bg-white/10 text-base py-5 px-8"
                                    id="hero-cta-book"
                                >
                                    Schedule a Strategy Review
                                </button>
                            </div>

                            <div className="flex flex-col gap-4 pl-1">
                                <TrustBadge text="Designed for business owners and working professionals" />
                                <TrustBadge text="Structured individually — no generic plans" />
                                <TrustBadge text="An advisor will review your specific numbers" />
                            </div>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Pre-Qual Form (2-step wizard)                                   */}
                {/* -------------------------------------------------------------- */}
                <section id="prequal" className="py-20 bg-brand-light scroll-mt-16">
                    <div className="section-container">
                        <div className="max-w-md mx-auto">
                            <p className="section-tag text-center">Qualification Check</p>
                            <h2 className="text-3xl sm:text-4xl font-bold text-center mb-3">
                                {submitted ? 'You\'re on the list.' : 'See if this strategy fits.'}
                            </h2>
                            <p className="text-brand-muted text-center mb-8">
                                {submitted
                                    ? 'Choose a time below and we\'ll talk through your options.'
                                    : 'Takes about 90 seconds. All fields required.'}
                            </p>

                            {!submitted ? (
                                <div className="card p-6 sm:p-8">
                                    {renderFormStep()}
                                </div>
                            ) : (
                                <div className="card p-8 text-center">
                                    <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                                        <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                    </div>
                                    <h3 className="text-xl font-bold mb-2">Your information was received.</h3>
                                    <p className="text-brand-muted mb-6 text-sm">
                                        Choose a time on the calendar below — the call is 20–30 minutes.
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
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Section 1: Why This Approach Makes Sense                        */}
                {/* -------------------------------------------------------------- */}
                <section className="py-20 bg-white">
                    <div className="section-container">
                        <p className="section-tag text-center">Structure</p>
                        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-14">Why This Approach Makes Sense</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
                            <div className="text-center sm:text-left">
                                <div className="w-12 h-12 rounded-lg bg-brand-light flex items-center justify-center mb-5 mx-auto sm:mx-0">
                                    <svg className="w-6 h-6 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                                </div>
                                <h3 className="font-bold mb-2">Growth Potential</h3>
                                <p className="text-sm text-brand-muted leading-relaxed">Tied to market performance to help outpace inflation.</p>
                            </div>
                            <div className="text-center sm:text-left">
                                <div className="w-12 h-12 rounded-lg bg-brand-light flex items-center justify-center mb-5 mx-auto sm:mx-0">
                                    <svg className="w-6 h-6 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                                </div>
                                <h3 className="font-bold mb-2">Downside Protection</h3>
                                <p className="text-sm text-brand-muted leading-relaxed">Structured to protect capital during market downturns.</p>
                            </div>
                            <div className="text-center sm:text-left">
                                <div className="w-12 h-12 rounded-lg bg-brand-light flex items-center justify-center mb-5 mx-auto sm:mx-0">
                                    <svg className="w-6 h-6 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                </div>
                                <h3 className="font-bold mb-2">Long-Term Income</h3>
                                <p className="text-sm text-brand-muted leading-relaxed">Designed for reliable, structured capital access.</p>
                            </div>
                            <div className="text-center sm:text-left">
                                <div className="w-12 h-12 rounded-lg bg-brand-light flex items-center justify-center mb-5 mx-auto sm:mx-0">
                                    <svg className="w-6 h-6 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                                </div>
                                <h3 className="font-bold mb-2">Built for Your Goals</h3>
                                <p className="text-sm text-brand-muted leading-relaxed">Customized exactly to your individual numbers.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Section 2: What Happens on the Call                             */}
                {/* -------------------------------------------------------------- */}
                <section className="py-20 bg-brand-light">
                    <div className="section-container text-center">
                        <p className="section-tag">Expectations</p>
                        <h2 className="text-3xl sm:text-4xl font-bold mb-10">What Happens on the Call</h2>
                        <div className="max-w-3xl mx-auto flex flex-col md:flex-row gap-8 text-left mb-14">
                            <div className="flex-1 bg-white p-6 rounded-2xl shadow-sm border border-brand-border">
                                <div className="text-brand-accent font-black text-2xl mb-2">01</div>
                                <h3 className="font-bold mb-2">Quick Overview of Goals</h3>
                                <p className="text-brand-muted text-sm">We'll review your current financial trajectory and what you want to achieve.</p>
                            </div>
                            <div className="flex-1 bg-white p-6 rounded-2xl shadow-sm border border-brand-border">
                                <div className="text-brand-accent font-black text-2xl mb-2">02</div>
                                <h3 className="font-bold mb-2">Walk Through the Structure</h3>
                                <p className="text-brand-muted text-sm">We explain how these specific strategies actually work in practice.</p>
                            </div>
                            <div className="flex-1 bg-white p-6 rounded-2xl shadow-sm border border-brand-border">
                                <div className="text-brand-accent font-black text-2xl mb-2">03</div>
                                <h3 className="font-bold mb-2">See If It Fits</h3>
                                <p className="text-brand-muted text-sm">A completely objective assessment if this makes sense for your situation.</p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-4 max-w-sm mx-auto">
                            <button
                                onClick={handlePrimaryCTA}
                                className="btn-primary w-full text-lg py-4 font-bold"
                            >
                                Speak With an Advisor Now
                            </button>
                            <button
                                onClick={() => scrollTo('booking')}
                                className="btn-outline w-full py-4 bg-white"
                            >
                                Schedule a Strategy Review
                            </button>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* FAQ                                                             */}
                {/* -------------------------------------------------------------- */}
                <section className="py-20 bg-white">
                    <div className="section-container">
                        <div className="max-w-2xl mx-auto">
                            <p className="section-tag text-center">Questions</p>
                            <h2 className="text-3xl sm:text-4xl font-bold text-center mb-10">
                                Frequently asked questions
                            </h2>
                            <div className="card p-6 sm:p-8">
                                {FAQS.map((faq) => <FAQItem key={faq.q} q={faq.q} a={faq.a} />)}
                            </div>
                            <p className="mt-6 text-xs text-center text-brand-muted">
                                Educational purposes only. Not financial, tax, or legal advice.
                            </p>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Booking                                                         */}
                {/* -------------------------------------------------------------- */}
                {submitted && (
                    <section id="booking" ref={calendarRef} className="py-20 bg-brand-light scroll-mt-16">
                        <div className="section-container">
                            <div className="max-w-3xl mx-auto">
                                <p className="section-tag text-center">Schedule</p>
                                <h2 className="text-3xl sm:text-4xl font-bold text-center mb-3">
                                    Book your strategy call
                                </h2>
                                <p className="text-brand-muted text-center mb-2">
                                    After you schedule, you&apos;ll be taken to a confirmation page.
                                </p>
                                <p className="text-xs text-center text-brand-muted mb-10">
                                    Not financial advice. Eligibility varies. No obligation.
                                </p>
                                <CalendlyWidget url={calendlyUrl} prefill={prefill} />
                            </div>
                        </div>
                    </section>
                )}

                {/* -------------------------------------------------------------- */}
                {/* Footer                                                          */}
                {/* -------------------------------------------------------------- */}
                <footer className="bg-brand-navy text-blue-200/60 py-10">
                    <div className="section-container text-center text-xs leading-relaxed space-y-2">
                        <p className="font-semibold text-white/80">Meta Coast</p>
                        <p>
                            This website is for informational purposes only and does not constitute financial, tax, investment, or
                            legal advice. Results and eligibility vary by individual. No guarantees of any kind are made or implied.
                        </p>
                        <p className="mt-4">&copy; {new Date().getFullYear()} Meta Coast. All rights reserved.</p>
                    </div>
                </footer>
            </div>
        </>
    );
}
