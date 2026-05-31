'use client';

import { useState } from 'react';

declare global {
  interface Window {
    fbq: any;
  }
}

export default function AgentApplicationForm() {
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        user_url: '',
        email: '',
        phone: '',
        npn: '',
        licensed: '',
        experience: ''
    });

    const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState('');

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Honeypot guard (Do not fire API, no meta lead, no success UI)
        if (formData.user_url) {
            // Silently block with no visible change per user requirements
            return;
        }

        // Execution concurrency blocker
        if (status === 'submitting') return;
        
        setStatus('submitting');
        setErrorMessage('');

        try {
            // Normalize phone to digits natively
            const cleanPhone = formData.phone.replace(/\D/g, '');

            const payload = {
                first_name: formData.first_name.trim(),
                last_name: formData.last_name.trim(),
                email: formData.email.trim().toLowerCase(),
                phone: cleanPhone,
                ...(formData.npn && formData.npn.trim() ? { npn_number: formData.npn.trim() } : {}),
                source: 'meta_tiktok_apply',
                notes: `Licensed: ${(formData.licensed || 'unknown').toUpperCase()} | Experience Segment: ${formData.experience || 'unknown'}`
            };

            const res = await fetch('/api/public/apply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json().catch(() => null);
            if (!res.ok) {
                // Return exact backend error which is now human readable
                throw new Error(data?.error?.message || data?.error || 'Submission failed');
            }

            // Only fire Lead after completely successful DB write from server
            if (typeof window !== 'undefined' && window.fbq) {
                window.fbq('track', 'Lead', {
                    content_name: 'Recruiting Application',
                    source: payload.source
                });
            }

            // Server-side CAPI event is now triggered natively upon successful application ingestion.

            setStatus('success');
        } catch (err: any) {
            setStatus('error');
            setErrorMessage(err.message);
        }
    };

    if (status === 'success') {
        return (
            <div className="text-center py-20 px-6 sm:px-12 bg-slate-900 rounded-[2rem] border border-[#22A559]/30 shadow-xl transition-all duration-500">
                <div className="w-20 h-20 bg-emerald-900/30 text-[#22A559] rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <h3 className="text-[32px] font-black text-slate-100 mb-4">Application Received</h3>
                <p className="text-lg text-slate-400 mb-8 max-w-lg mx-auto">
                    We&apos;ve received your information. A member of our leadership team will reach out to schedule an introductory call.
                </p>
            </div>
        );
    }

    return (
        <form className="space-y-4" onSubmit={handleSubmit} id="apply">
            <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
                {/* Honeypot field */}
                <div aria-hidden="true" style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', zIndex: -1 }}>
                    <label htmlFor="user_url">Website URL (Leave blank)</label>
                    <input type="text" id="user_url" name="user_url" tabIndex={-1} autoComplete="off" value={formData.user_url} onChange={handleChange} />
                </div>
                
                <div>
                    <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">First Name *</label>
                    <input required type="text" name="first_name" value={formData.first_name} onChange={handleChange} className="w-full bg-slate-800 border border-slate-700 px-4 py-2.5 md:py-3 rounded-xl focus:border-[#22A559] focus:ring-1 focus:ring-[#22A559] outline-none transition-all text-[16px] md:text-lg font-medium text-slate-200 placeholder-slate-500 shadow-xl" placeholder="Alexander" />
                </div>
                <div>
                    <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">Last Name *</label>
                    <input required type="text" name="last_name" value={formData.last_name} onChange={handleChange} className="w-full bg-slate-800 border border-slate-700 px-4 py-2.5 md:py-3 rounded-xl focus:border-[#22A559] focus:ring-1 focus:ring-[#22A559] outline-none transition-all text-[16px] md:text-lg font-medium text-slate-200 placeholder-slate-500 shadow-xl" placeholder="Smith" />
                </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
                <div>
                    <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">Email Address *</label>
                    <input required type="email" name="email" value={formData.email} onChange={handleChange} className="w-full bg-slate-800 border border-slate-700 px-4 py-2.5 md:py-3 rounded-xl focus:border-[#22A559] focus:ring-1 focus:ring-[#22A559] outline-none transition-all text-[16px] md:text-lg font-medium text-slate-200 placeholder-slate-500 shadow-xl" placeholder="alex@example.com" />
                </div>
                <div>
                    <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">Phone Number *</label>
                    <input required type="tel" name="phone" value={formData.phone} onChange={handleChange} className="w-full bg-slate-800 border border-slate-700 px-4 py-2.5 md:py-3 rounded-xl focus:border-[#22A559] focus:ring-1 focus:ring-[#22A559] outline-none transition-all text-[16px] md:text-lg font-medium text-slate-200 placeholder-slate-500 shadow-xl" placeholder="(555) 000-0000" />
                </div>
            </div>
            
            <div>
                <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">Are you currently a licensed life insurance agent? *</label>
                <div className="grid grid-cols-2 gap-4">
                    <label className="flex items-center justify-center p-3.5 md:p-4 border border-slate-700 bg-slate-800 shadow-xl rounded-xl cursor-pointer hover:border-[#22A559] transition-colors relative">
                        <input required type="radio" name="licensed" value="yes" onChange={handleChange} className="hidden peer" />
                        <div className="absolute inset-0 border-2 border-transparent peer-checked:border-[#22A559] rounded-xl pointer-events-none"></div>
                        <span className="font-bold text-[15px] md:text-[16px] text-slate-200">Yes, I am licensed</span>
                    </label>
                    <label className="flex items-center justify-center p-3.5 md:p-4 border border-slate-700 bg-slate-800 shadow-xl rounded-xl cursor-pointer hover:border-[#22A559] transition-colors relative">
                        <input required type="radio" name="licensed" value="no" onChange={handleChange} className="hidden peer" />
                        <div className="absolute inset-0 border-2 border-transparent peer-checked:border-[#22A559] rounded-xl pointer-events-none"></div>
                        <span className="font-bold text-[15px] md:text-[16px] text-slate-200">Not licensed, but willing to learn</span>
                    </label>
                </div>
            </div>

            <div>
                <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">Experience Level *</label>
                <select required name="experience" value={formData.experience} onChange={handleChange} className="w-full bg-slate-800 border border-slate-700 px-4 py-2.5 md:py-3 rounded-xl focus:border-[#22A559] focus:ring-1 focus:ring-[#22A559] outline-none transition-all text-[16px] md:text-lg font-medium text-slate-200 placeholder-slate-500 shadow-xl appearance-none">
                    <option value="">Select your experience</option>
                    <option value="new">New / Unlicensed</option>
                    <option value="1-3">1-3 Years</option>
                    <option value="3-5">3-5 Years</option>
                    <option value="5+">5+ Years (Top Producer)</option>
                </select>
            </div>

            <div>
                <label className="block text-[13px] md:text-[14px] font-bold text-slate-200 uppercase tracking-wider mb-1.5">NPN (Optional)</label>
                <input type="text" name="npn" value={formData.npn} onChange={handleChange} className="w-full bg-slate-800 border border-slate-700 px-4 py-2.5 md:py-3 rounded-xl focus:border-[#22A559] focus:ring-1 focus:ring-[#22A559] outline-none transition-all text-[16px] md:text-lg font-medium text-slate-200 placeholder-slate-500 shadow-xl" placeholder="12345678" />
            </div>
            
            {status === 'error' && (
                <div className="p-4 bg-red-900/30 text-red-400 border border-red-800 rounded-xl text-center font-medium text-[15px]">
                    {errorMessage}
                </div>
            )}

            <div className="pt-2">
                <button disabled={status === 'submitting'} type="submit" className="w-full bg-[#22A559] text-white font-black text-[18px] md:text-[20px] py-4 md:py-5 rounded-xl shadow-[0_10px_20px_rgba(34,165,89,0.25)] hover:shadow-[0_15px_30px_rgba(34,165,89,0.4)] hover:-translate-y-0.5 transition-all duration-300 border border-[#26b864] disabled:bg-[#1a8545] disabled:transform-none disabled:shadow-none disabled:cursor-wait">
                    {status === 'submitting' ? 'Submitting...' : 'Apply to Learn More'}
                </button>
            </div>
        </form>
    );
}
