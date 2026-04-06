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

        // Execution concurrency blocker seamlessly flawlessly
        if (status === 'submitting') return;
        
        // Anti-bot check
        if (formData.user_url) {
            console.warn("Bot detected");
            return;
        }

        setStatus('submitting');
        setErrorMessage('');

        try {
            // Dialing system alignment
            const cleanPhone = formData.phone.replace(/\D/g, '');

            // DTO Alignment cleanly efficiently securely natively flexibly completely smoothly
            const payload = {
                first_name: formData.first_name,
                last_name: formData.last_name,
                email: formData.email,
                phone: cleanPhone,
                ...(formData.npn ? { npn_number: formData.npn } : {}),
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
                throw new Error(data?.error?.message || data?.error || 'Submission failed');
            }

            // Only fire Lead after successful DB write from /api/public/apply
            if (typeof window !== 'undefined' && window.fbq) {
                window.fbq('track', 'Lead', {
                    content_name: 'Recruiting Application',
                    source: 'meta_tiktok_apply'
                });
            }

            // Fire CAPI event
            fetch('/api/meta-conversion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ source: 'meta_tiktok_apply' })
            }).catch(console.error);

            setStatus('success');
        } catch (err: any) {
            setStatus('error');
            setErrorMessage(err.message);
        }
    };

    if (status === 'success') {
        return (
            <div className="text-center py-20 px-6 sm:px-12 bg-white rounded-[2rem] border border-[#22A559]/30 shadow-sm transition-all duration-500">
                <div className="w-20 h-20 bg-green-50 text-[#22A559] rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <h3 className="text-[32px] font-black text-[#0F2A44] mb-4">Application Received</h3>
                <p className="text-lg text-[#0F2A44]/70 mb-8 max-w-lg mx-auto">
                    We&apos;ve received your information. A member of our leadership team will reach out to schedule an introductory call.
                </p>
            </div>
        );
    }

    return (
        <form className="space-y-5 md:space-y-6" onSubmit={handleSubmit} id="apply">
            <div className="grid sm:grid-cols-3 gap-6 md:gap-8">
                {/* Honeypot field */}
                <div aria-hidden="true" style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', zIndex: -1 }}>
                    <label htmlFor="user_url">Website URL (Leave blank)</label>
                    <input type="text" id="user_url" name="user_url" tabIndex={-1} autoComplete="off" value={formData.user_url} onChange={handleChange} />
                </div>
                
                <div>
                    <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">First Name *</label>
                    <input required type="text" name="first_name" value={formData.first_name} onChange={handleChange} className="w-full bg-white border border-gray-200 px-4 py-3 rounded-2xl focus:border-[#22A559] outline-none transition-all text-lg font-medium shadow-sm" placeholder="Alexander" />
                </div>
                <div>
                    <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">Last Name *</label>
                    <input required type="text" name="last_name" value={formData.last_name} onChange={handleChange} className="w-full bg-white border border-gray-200 px-4 py-3 rounded-2xl focus:border-[#22A559] outline-none transition-all text-lg font-medium shadow-sm" placeholder="Smith" />
                </div>
                <div>
                    <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">NPN (Optional)</label>
                    <input type="text" name="npn" value={formData.npn} onChange={handleChange} className="w-full bg-white border border-gray-200 px-4 py-3 rounded-2xl focus:border-[#22A559] outline-none transition-all text-lg font-medium shadow-sm" placeholder="12345678" />
                </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-6 md:gap-8">
                <div>
                    <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">Email Address *</label>
                    <input required type="email" name="email" value={formData.email} onChange={handleChange} className="w-full bg-white border border-gray-200 px-4 py-3 rounded-2xl focus:border-[#22A559] outline-none transition-all text-lg font-medium shadow-sm" placeholder="alex@example.com" />
                </div>
                <div>
                    <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">Phone Number *</label>
                    <input required type="tel" name="phone" value={formData.phone} onChange={handleChange} className="w-full bg-white border border-gray-200 px-4 py-3 rounded-2xl focus:border-[#22A559] outline-none transition-all text-lg font-medium shadow-sm" placeholder="(555) 000-0000" />
                </div>
            </div>
            
            <div>
                <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">Are you currently a licensed life insurance agent? *</label>
                <div className="grid grid-cols-2 gap-6">
                    <label className="flex items-center justify-center p-5 border border-gray-200 bg-white shadow-sm rounded-2xl cursor-pointer hover:border-[#22A559] transition-colors relative">
                        <input required type="radio" name="licensed" value="yes" onChange={handleChange} className="hidden peer" />
                        <div className="absolute inset-0 border-2 border-transparent peer-checked:border-[#22A559] rounded-2xl pointer-events-none"></div>
                        <span className="font-bold text-[17px] text-[#0F2A44]">Yes, I am licensed</span>
                    </label>
                    <label className="flex items-center justify-center p-5 border border-gray-200 bg-white shadow-sm rounded-2xl cursor-pointer hover:border-[#22A559] transition-colors relative">
                        <input required type="radio" name="licensed" value="no" onChange={handleChange} className="hidden peer" />
                        <div className="absolute inset-0 border-2 border-transparent peer-checked:border-[#22A559] rounded-2xl pointer-events-none"></div>
                        <span className="font-bold text-[17px] text-[#0F2A44]">No, but willing</span>
                    </label>
                </div>
            </div>

            <div>
                <label className="block text-[15px] font-bold text-[#0F2A44] uppercase tracking-wider mb-3">Experience Level *</label>
                <select required name="experience" value={formData.experience} onChange={handleChange} className="w-full bg-white border border-gray-200 px-4 py-3 rounded-2xl focus:border-[#22A559] outline-none transition-all text-lg font-medium text-[#0F2A44] shadow-sm appearance-none">
                    <option value="">Select your experience</option>
                    <option value="new">New / Unlicensed</option>
                    <option value="1-3">1-3 Years</option>
                    <option value="3-5">3-5 Years</option>
                    <option value="5+">5+ Years (Top Producer)</option>
                </select>
            </div>
            
            {status === 'error' && (
                <div className="p-4 bg-red-50 text-red-600 border border-red-200 rounded-xl text-center font-medium">
                    {errorMessage}
                </div>
            )}

            <button disabled={status === 'submitting'} type="submit" className="w-full bg-[#22A559] text-white font-bold text-[22px] py-5 md:py-6 rounded-2xl shadow-[0_15px_30px_rgba(34,165,89,0.3)] hover:shadow-[0_20px_40px_rgba(34,165,89,0.5)] hover:-translate-y-1 transition-all duration-300 mt-6 border border-[#26b864] disabled:opacity-70 disabled:cursor-not-allowed">
                {status === 'submitting' ? 'Submitting...' : 'Apply Now'}
            </button>
        </form>
    );
}
