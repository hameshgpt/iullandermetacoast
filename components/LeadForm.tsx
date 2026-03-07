'use client';

import { useEffect, useState } from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface FormData {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    phone_consent: boolean;
    age: string;
    primary_interest: string;
    financial_engagement: string[];
    tcpa: boolean;
}

interface UTMs {
    utm_source?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
    fbclid?: string;
}

type Step1Errors = Partial<Record<'first_name' | 'last_name' | 'email' | 'phone' | 'phone_consent', string>>;
type Step2Errors = Partial<Record<'age' | 'primary_interest' | 'financial_engagement' | 'tcpa', string>>;

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PRIMARY_INTEREST_OPTIONS = [
    { value: 'protect', label: 'Protecting money I\'ve already built' },
    { value: 'safer_growth', label: 'Safer long-term growth strategies' },
    { value: 'reduce_taxes', label: 'Reducing long-term taxes' },
    { value: 'explore_alternatives', label: 'Exploring alternatives to traditional investing' },
];

const FINANCIAL_ENGAGEMENT_OPTIONS = [
    { value: '401k', label: '401(k)' },
    { value: 'ira', label: 'IRA' },
    { value: 'brokerage', label: 'Brokerage account' },
    { value: 'real_estate', label: 'Real estate investments' },
    { value: 'none', label: 'None currently' },
];

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function FieldError({ msg }: { msg?: string }) {
    if (!msg) return null;
    return <p className="mt-1.5 text-xs text-red-500 font-medium">{msg}</p>;
}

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
// Component
// ---------------------------------------------------------------------------
interface LeadFormProps {
    onSuccess: (prefill: { name: string; email: string }) => void;
}

export default function LeadForm({ onSuccess }: LeadFormProps) {
    const EMPTY_FORM: FormData = {
        first_name: '', last_name: '', email: '', phone: '', phone_consent: false,
        age: '', primary_interest: '', financial_engagement: [], tcpa: false,
    };

    const [formData, setFormData] = useState<FormData>(EMPTY_FORM);
    const [step, setStep] = useState<1 | 2>(1);
    const [step1Errors, setStep1Errors] = useState<Step1Errors>({});
    const [step2Errors, setStep2Errors] = useState<Step2Errors>({});
    const [submitting, setSubmitting] = useState(false);
    const [phoneChecking, setPhoneChecking] = useState(false);
    const [apiError, setApiError] = useState('');

    // Restore from localStorage on mount
    useEffect(() => {
        try {
            const saved = localStorage.getItem('lp_lead');
            if (saved) {
                const parsed = JSON.parse(saved);
                setFormData((prev) => ({ ...prev, ...parsed }));
            }
        } catch { }
    }, []);

    function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            setFormData((prev) => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
        } else if (name === 'phone') {
            clearStep1Error('phone');
            setFormData((prev) => ({ ...prev, phone: formatPhone(value) }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    }

    function handleCheckboxGroupChange(name: 'financial_engagement', value: string, checked: boolean) {
        setFormData((prev) => {
            let current = [...prev[name]];
            if (checked) {
                if (value === 'none') current = ['none'];
                else {
                    current = current.filter((v) => v !== 'none');
                    current.push(value);
                }
            } else {
                current = current.filter((v) => v !== value);
            }
            return { ...prev, [name]: current };
        });
        clearStep2Error(name);
    }

    function clearStep1Error(field: keyof Step1Errors) {
        setStep1Errors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    }
    function clearStep2Error(field: keyof Step2Errors) {
        setStep2Errors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    }

    function validateStep1(): boolean {
        const errs: Step1Errors = {};
        if (!formData.first_name.trim()) errs.first_name = 'Required';
        if (!formData.last_name.trim()) errs.last_name = 'Required';
        if (!emailRe.test(formData.email)) errs.email = 'Enter a valid email address';
        const digits = formData.phone.replace(/\D/g, '');
        if (digits.length < 10) errs.phone = 'Enter a 10-digit US phone number';
        if (!formData.phone_consent) errs.phone_consent = 'Please confirm your consent to continue';
        setStep1Errors(errs);
        return Object.keys(errs).length === 0;
    }

    function validateStep2(): boolean {
        const errs: Step2Errors = {};
        const ageNum = Number(formData.age);
        if (!formData.age || isNaN(ageNum) || ageNum < 18 || ageNum > 75) {
            errs.age = 'A valid age between 18 and 75 is required';
        }
        if (!formData.primary_interest) errs.primary_interest = 'Please select your primary interest';
        if (formData.financial_engagement.length === 0) errs.financial_engagement = 'Please select at least one option';
        if (!formData.tcpa) errs.tcpa = 'Please confirm your consent to continue';
        setStep2Errors(errs);
        return Object.keys(errs).length === 0;
    }

    async function handleNextStep(e: React.FormEvent) {
        e.preventDefault();
        if (!validateStep1()) return;

        setPhoneChecking(true);
        try {
            const res = await fetch('/api/phone-check', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: formData.phone, country: 'US' }),
            });
            const data = await res.json();

            if (res.ok && data.ok && data.blocked) {
                setStep1Errors((prev) => ({
                    ...prev,
                    phone: 'Please enter a valid mobile number. VOIP or temporary numbers are not accepted.',
                }));
                setPhoneChecking(false);
                return;
            }
        } catch {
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

        // Fire FormComplete event for Meta analytics
        if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
            window.fbq('trackCustom', 'FormComplete');
        }

        setSubmitting(false);
        onSuccess({ name: `${formData.first_name} ${formData.last_name}`, email: formData.email });
    }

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
                        id="phone" name="phone" type="tel" inputMode="numeric" pattern="[0-9]*"
                        value={formData.phone}
                        onChange={(e) => { handleChange(e); clearStep1Error('phone'); }}
                        placeholder="(555) 000-0000" className={`form-input ${step1Errors.phone ? 'border-red-400 focus:ring-red-400' : ''}`}
                        autoComplete="tel-national"
                        maxLength={14}
                    />
                    <div className={`mt-3 flex items-start gap-3 p-3 rounded-lg ${step1Errors.phone_consent ? 'bg-red-50 border border-red-200' : 'bg-brand-light'}`}>
                        <input
                            id="phone_consent" name="phone_consent" type="checkbox"
                            checked={formData.phone_consent}
                            onChange={(e) => { handleChange(e); clearStep1Error('phone_consent'); }}
                            className="mt-0.5 w-4 h-4 rounded border-brand-border text-brand-accent focus:ring-brand-accent cursor-pointer flex-shrink-0"
                        />
                        <label htmlFor="phone_consent" className="text-xs text-brand-muted leading-relaxed cursor-pointer">
                            I consent to receive calls and texts from our licensed advisors. Msg &amp; data rates may apply. Opt out anytime.
                        </label>
                    </div>
                    <FieldError msg={step1Errors.phone} />
                    <FieldError msg={step1Errors.phone_consent} />
                </div>

                <button type="submit" disabled={phoneChecking} className="btn-primary w-full py-4 text-base disabled:opacity-60 disabled:cursor-not-allowed">
                    {phoneChecking ? 'Checking number...' : 'Continue'}
                    {!phoneChecking && (
                        <svg className="ml-2 w-4 h-4 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    )}
                </button>
                <p className="text-center text-xs text-brand-muted">No obligation. Not financial advice.</p>
            </form>
        );
    }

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
                <label htmlFor="age" className="form-label">What is your age? *</label>
                <input
                    id="age" name="age" type="number" inputMode="numeric" min="18" max="75" pattern="[0-9]*"
                    value={formData.age}
                    onChange={(e) => { handleChange(e); clearStep2Error('age'); }}
                    placeholder="e.g. 45" className={`form-input ${step2Errors.age ? 'border-red-400 focus:ring-red-400' : ''}`}
                />
                <FieldError msg={step2Errors.age} />
            </div>

            <div>
                <label className="form-label">What are you most interested in learning about? *</label>
                <div className="space-y-3 mt-2">
                    {PRIMARY_INTEREST_OPTIONS.map((opt) => (
                        <label key={opt.value} className="flex items-start gap-3 cursor-pointer group p-3 rounded-lg border border-brand-border bg-white hover:border-brand-accent/50 transition-colors">
                            <input
                                type="radio"
                                name="primary_interest"
                                value={opt.value}
                                checked={formData.primary_interest === opt.value}
                                onChange={(e) => { handleChange(e); clearStep2Error('primary_interest'); }}
                                className="mt-1 w-5 h-5 flex-shrink-0 text-brand-accent focus:ring-brand-accent"
                            />
                            <span className="text-brand-navy font-medium leading-tight">
                                {opt.label}
                            </span>
                        </label>
                    ))}
                </div>
                <FieldError msg={step2Errors.primary_interest} />
            </div>

            <div>
                <label className="form-label">Do you currently contribute to any of these? *</label>
                <div className="space-y-3 mt-2">
                    {FINANCIAL_ENGAGEMENT_OPTIONS.map((opt) => (
                        <label key={opt.value} className="flex items-center gap-3 cursor-pointer group">
                            <div className="relative flex items-center justify-center">
                                <input
                                    type="checkbox"
                                    name="financial_engagement"
                                    value={opt.value}
                                    checked={formData.financial_engagement.includes(opt.value)}
                                    onChange={(e) => handleCheckboxGroupChange('financial_engagement', opt.value, e.target.checked)}
                                    className="w-5 h-5 rounded border-brand-border text-brand-accent focus:ring-brand-accent transition-colors"
                                />
                            </div>
                            <span className="text-sm text-brand-navy font-medium group-hover:text-brand-accent transition-colors">
                                {opt.label}
                            </span>
                        </label>
                    ))}
                </div>
                <FieldError msg={step2Errors.financial_engagement} />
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
                {submitting ? 'Submitting...' : 'Continue to Calendar'}
            </button>
            <p className="text-center text-xs text-brand-muted">Secure your time on the next step. No obligation.</p>
        </form>
    );
}
