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
    honeypot?: string;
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

const SAVINGS_RANGE_OPTIONS = [
    { value: 'under_50k', label: 'Under $50,000' },
    { value: '50k_100k', label: '$50,000 - $100,000' },
    { value: '100k_250k', label: '$100,000 - $250,000' },
    { value: '250k_plus', label: '$250,000+' },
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
        age: '', primary_interest: '', financial_engagement: [], tcpa: false, honeypot: ''
    };

    const [formData, setFormData] = useState<FormData>(EMPTY_FORM);
    const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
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
            clearError('phone');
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
        clearError(name);
    }

    function clearError(field: keyof FormData) {
        setErrors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    }

    function validate(): boolean {
        const errs: Record<string, string> = {};
        if (!formData.first_name.trim()) errs.first_name = 'Required';
        if (!formData.last_name.trim()) errs.last_name = 'Required';
        if (!emailRe.test(formData.email)) errs.email = 'Enter a valid email address';
        const digits = formData.phone.replace(/\D/g, '');
        if (digits.length < 10) errs.phone = 'Enter a 10-digit US phone number';
        if (!formData.phone_consent && !formData.tcpa) errs.tcpa = 'Please confirm your consent to continue';
        if (!formData.tcpa) errs.tcpa = 'Please confirm your consent to continue';
        
        setErrors(errs);
        return Object.keys(errs).length === 0;
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        
        // Anti-bot check
        if (formData.honeypot) {
            console.log("Honeypot filled");
            onSuccess({ name: formData.first_name, email: formData.email });
            return;
        }
        if (!validate()) return;

        setSubmitting(true);
        setApiError('');

        // Optional phone check here if desired, but we can just use our existing server logic 
        // that creates the lead and drops invalid ones, or we can await it here.
        setPhoneChecking(true);
        try {
            const res = await fetch('/api/phone-check', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: formData.phone, country: 'US' }),
            });
            const data = await res.json();

            if (res.ok && data.ok && data.blocked) {
                setErrors((prev) => ({
                    ...prev,
                    phone: 'Please enter a valid mobile number. VOIP or temporary numbers are not accepted.',
                }));
                setPhoneChecking(false);
                setSubmitting(false);
                return;
            }
        } catch {
            console.warn('[phone-check] Could not reach validation API — proceeding.');
        }
        setPhoneChecking(false);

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

    return (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Honeypot field - hidden from humans */}
            <div aria-hidden="true" style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', zIndex: -1 }}>
                <label htmlFor="website">Website URL (Leave blank)</label>
                <input type="text" id="website" name="honeypot" tabIndex={-1} autoComplete="off" value={formData.honeypot} onChange={handleChange} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="first_name" className="form-label">First Name *</label>
                    <input
                        id="first_name" name="first_name" type="text"
                        value={formData.first_name}
                        onChange={(e) => { handleChange(e); clearError('first_name'); }}
                        placeholder="Alex" className={`form-input ${errors.first_name ? 'border-red-400 focus:ring-red-400' : ''}`}
                        autoComplete="given-name"
                    />
                    <FieldError msg={errors.first_name} />
                </div>

                <div>
                    <label htmlFor="last_name" className="form-label">Last Name *</label>
                    <input
                        id="last_name" name="last_name" type="text"
                        value={formData.last_name}
                        onChange={(e) => { handleChange(e); clearError('last_name'); }}
                        placeholder="Smith" className={`form-input ${errors.last_name ? 'border-red-400 focus:ring-red-400' : ''}`}
                        autoComplete="family-name"
                    />
                    <FieldError msg={errors.last_name} />
                </div>
            </div>

            <div>
                <label htmlFor="email" className="form-label">Email Address *</label>
                <input
                    id="email" name="email" type="email" inputMode="email"
                    value={formData.email}
                    onChange={(e) => { handleChange(e); clearError('email'); }}
                    placeholder="alex@example.com" className={`form-input ${errors.email ? 'border-red-400 focus:ring-red-400' : ''}`}
                    autoComplete="email"
                />
                <FieldError msg={errors.email} />
            </div>

            <div>
                <label htmlFor="phone" className="form-label">Phone Number *</label>
                <input
                    id="phone" name="phone" type="tel" inputMode="numeric" pattern="[0-9]*"
                    value={formData.phone}
                    onChange={(e) => { handleChange(e); clearError('phone'); }}
                    placeholder="(555) 000-0000" className={`form-input ${errors.phone ? 'border-red-400 focus:ring-red-400' : ''}`}
                    autoComplete="tel-national"
                    maxLength={14}
                />
                <FieldError msg={errors.phone} />
            </div>

            <div>
                <label htmlFor="primary_interest" className="form-label">Retirement Savings Range (Optional)</label>
                <select
                    id="primary_interest" name="primary_interest"
                    value={formData.primary_interest}
                    onChange={handleChange}
                    className="form-input bg-white"
                >
                    <option value="">Select range...</option>
                    {SAVINGS_RANGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
            </div>

            {/* TCPA */}
            <div className={`flex items-start gap-3 p-4 rounded-lg mt-6 bg-brand-light ${errors.tcpa ? 'border border-red-300' : ''}`}>
                <input
                    id="tcpa" name="tcpa" type="checkbox"
                    checked={formData.tcpa}
                    onChange={(e) => { handleChange(e); clearError('tcpa'); }}
                    className="mt-0.5 w-4 h-4 rounded border-brand-border text-brand-accent focus:ring-brand-accent cursor-pointer flex-shrink-0"
                />
                <label htmlFor="tcpa" className="text-[11px] sm:text-xs text-brand-muted leading-relaxed cursor-pointer">
                    I consent to be contacted by phone, text, or email by a licensed advisor about financial strategies.
                    This is not a commitment to purchase any product and I may withdraw consent at any time. Msg & data rates may apply.
                </label>
            </div>
            <FieldError msg={errors.tcpa} />

            {apiError && (
                <p className="text-red-600 text-sm font-medium bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                    {apiError}
                </p>
            )}

            <button
                type="submit"
                disabled={submitting || phoneChecking}
                className="btn-primary w-full py-4 text-base disabled:opacity-60 disabled:cursor-not-allowed mt-4"
                id="form-submit-btn"
            >
                {submitting || phoneChecking ? 'Submitting...' : 'Submit Request'}
            </button>
            <p className="text-center text-xs text-brand-muted">Secure your personalized review. No obligation.</p>
        </form>
    );
}
