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
    state: string;
    age: string;
    main_reason: string;
    retirement_accounts: string[];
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
type Step2Errors = Partial<Record<'state' | 'age' | 'main_reason' | 'retirement_accounts' | 'tcpa', string>>;

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const US_STATES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA',
    'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT',
    'VA', 'WA', 'WV', 'WI', 'WY',
];

const MAIN_REASON_OPTIONS = [
    { value: '', label: 'Select main reason...' },
    { value: 'protect', label: 'Protect what I’ve built' },
    { value: 'reduce_taxes', label: 'Reduce long-term taxes' },
    { value: 'safer_growth', label: 'Structure safer growth' },
    { value: 'plan_income', label: 'Plan future income' },
];

const RETIREMENT_ACCOUNT_OPTIONS = [
    { value: '401k', label: '401(k)' },
    { value: 'ira', label: 'IRA' },
    { value: 'brokerage', label: 'Brokerage account' },
    { value: 'real_estate', label: 'Real estate' },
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
        first_name: '', last_name: '', email: '', phone: '',
        state: '', age: '', main_reason: '', retirement_accounts: [], tcpa: false,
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
                if (parsed.email && parsed.first_name) {
                    onSuccess({ name: `${parsed.first_name} ${parsed.last_name}`, email: parsed.email });
                }
            }
        } catch { }
        // eslint-disable-next-line react-hooks/exhaustive-deps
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

    function handleCheckboxGroupChange(name: 'retirement_accounts', value: string, checked: boolean) {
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
        setStep1Errors(errs);
        return Object.keys(errs).length === 0;
    }

    function validateStep2(): boolean {
        const errs: Step2Errors = {};
        if (!formData.state) errs.state = 'Required';
        if (!formData.age || isNaN(Number(formData.age)) || Number(formData.age) < 18) {
            errs.age = 'A valid age over 18 is required';
        }
        if (!formData.main_reason) errs.main_reason = 'Required';
        if (formData.retirement_accounts.length === 0) errs.retirement_accounts = 'Please select at least one option';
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
                <label htmlFor="age" className="form-label">What&apos;s your age? *</label>
                <input
                    id="age" name="age" type="number" inputMode="numeric" min="18" max="120"
                    value={formData.age}
                    onChange={(e) => { handleChange(e); clearStep2Error('age'); }}
                    placeholder="e.g. 45" className={`form-input ${step2Errors.age ? 'border-red-400 focus:ring-red-400' : ''}`}
                />
                <FieldError msg={step2Errors.age} />
            </div>

            <div>
                <label htmlFor="main_reason" className="form-label">What&apos;s the main reason you&apos;re booking this call? *</label>
                <select
                    id="main_reason" name="main_reason"
                    value={formData.main_reason}
                    onChange={(e) => { handleChange(e); clearStep2Error('main_reason'); }}
                    className={`form-input ${step2Errors.main_reason ? 'border-red-400 focus:ring-red-400' : ''}`}
                >
                    {MAIN_REASON_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <FieldError msg={step2Errors.main_reason} />
            </div>

            <div>
                <label className="form-label">Are you currently contributing to any retirement or investment accounts? *</label>
                <div className="space-y-3 mt-2">
                    {RETIREMENT_ACCOUNT_OPTIONS.map((opt) => (
                        <label key={opt.value} className="flex items-center gap-3 cursor-pointer group">
                            <div className="relative flex items-center justify-center">
                                <input
                                    type="checkbox"
                                    name="retirement_accounts"
                                    value={opt.value}
                                    checked={formData.retirement_accounts.includes(opt.value)}
                                    onChange={(e) => handleCheckboxGroupChange('retirement_accounts', opt.value, e.target.checked)}
                                    className="w-5 h-5 rounded border-brand-border text-brand-accent focus:ring-brand-accent transition-colors"
                                />
                            </div>
                            <span className="text-sm text-brand-navy font-medium group-hover:text-brand-accent transition-colors">
                                {opt.label}
                            </span>
                        </label>
                    ))}
                </div>
                <FieldError msg={step2Errors.retirement_accounts} />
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
