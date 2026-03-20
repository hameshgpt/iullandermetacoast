'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useLiveHours } from '@/hooks/useLiveHours';
import LeadForm from '@/components/LeadForm';

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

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
function scrollTo(id: string) {
    let el = document.getElementById(id);
    if (!el && id === 'booking') {
        el = document.getElementById('prequal');
    }
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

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

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function LandingPage() {
    const router = useRouter();
    const { isLiveHours, isInitialized } = useLiveHours();

    const [submitted, setSubmitted] = useState(false);
    const heroRef = useRef<HTMLElement>(null);
    const formSectionRef = useRef<HTMLElement>(null);

    const [isPastHero, setIsPastHero] = useState(false);
    const [isAtFormOrBelow, setIsAtFormOrBelow] = useState(false);

    useEffect(() => {
        const heroObserver = new IntersectionObserver(
            ([entry]) => {
                setIsPastHero(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
            },
            { threshold: 0 }
        );

        const formObserver = new IntersectionObserver(
            ([entry]) => {
                // Check if form or anything below it is in view
                // If boundingClientRect.top <= window.innerHeight, it's on screen or above screen
                const isVisibleOrAbove = entry.isIntersecting || entry.boundingClientRect.top <= 0;
                setIsAtFormOrBelow(isVisibleOrAbove);
            },
            { threshold: 0, rootMargin: '0px' }
        );

        if (heroRef.current) heroObserver.observe(heroRef.current);
        if (formSectionRef.current) formObserver.observe(formSectionRef.current);

        return () => {
            heroObserver.disconnect();
            formObserver.disconnect();
        };
    }, []);

    // ---- Handlers ----
    function handlePrimaryCTA() {
        if (!isInitialized) return;
        if (isLiveHours) {
            setTimeout(() => {
                window.location.href = 'tel:+18000000000';
            }, 150);
        } else {
            router.push('/after-hours');
        }
    }

    return (
        <>
            {/* ---------------------------------------------------------------- */}
            {/* Sticky Mobile CTA Bar                                            */}
            {/* ---------------------------------------------------------------- */}
            {(!submitted && isPastHero && !isAtFormOrBelow) && (
                <div className="fixed bottom-0 left-0 right-0 z-50 sm:hidden bg-brand-navy border-t border-brand-accent/20 px-4 pt-3 pb-5 shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.5)]">
                    <div className="flex gap-3 max-w-md mx-auto">
                        <button
                            onClick={handlePrimaryCTA}
                            className="btn-primary flex-1 text-[13px] py-3 font-bold tracking-wide leading-tight shadow-md shadow-brand-accent/20"
                            id="mobile-cta-call"
                        >
                            Speak With a<br />Licensed Advisor Now
                        </button>
                        <button
                            onClick={() => scrollTo('prequal')}
                            className="flex-1 border border-white/20 text-white rounded-lg text-[13px] font-semibold tracking-wide flex items-center justify-center bg-white/5 hover:bg-white/10 transition-colors"
                            id="mobile-cta-book"
                        >
                            Request a<br />Strategy Review
                        </button>
                    </div>
                </div>
            )}

            <div className="min-h-screen bg-white">
                {/* -------------------------------------------------------------- */}
                {/* Subtle Brand Header                                             */}
                {/* -------------------------------------------------------------- */}
                <header className="sticky top-0 z-[60] w-full bg-brand-navy border-b border-brand-accent/10 shadow-sm transition-all">
                    <div className="section-container flex items-center justify-between h-14 w-full">
                        <div className="flex items-center w-full justify-between">
                            <Image
                                src="/mcf_logo_final_transparent.png"
                                alt="Meta Coast Financial"
                                width={180}
                                height={40}
                                className="h-14 w-auto object-contain opacity-90"
                            />
                            <button
                                onClick={() => scrollTo('prequal')}
                                className="text-xs font-semibold tracking-wide text-white/80 hover:text-white transition-colors"
                            >
                                Request Review
                            </button>
                        </div>
                    </div>
                </header>

                {/* -------------------------------------------------------------- */}
                {/* Hero                                                            */}
                {/* -------------------------------------------------------------- */}
                <section ref={heroRef} className="bg-gradient-to-br from-brand-navy via-brand-slate to-brand-navy text-white pt-10 pb-16 sm:pt-20 sm:pb-24 relative overflow-hidden">
                    {/* Faint Brand Emblem Watermark in background */}
                    <div className="absolute top-[30%] right-0 -translate-y-1/2 translate-x-[20%] opacity-[0.03] pointer-events-none mix-blend-screen hidden lg:block">
                        <Image
                            src="/mcf_logo_final_transparent.png"
                            alt="Watermark"
                            width={1200}
                            height={1200}
                            priority
                            className="object-contain scale-[2.0]"
                        />
                    </div>

                    <div className="section-container relative z-10">
                        <div className="flex flex-col lg:flex-row gap-10 lg:gap-16 items-start lg:items-center">
                            {/* Left Text Column */}
                            <div className="w-full lg:flex-1 lg:max-w-2xl order-1 relative z-20">
                                {/* 1. Logo (2-3x larger) */}
                                <div className="mb-8">
                                    <Image
                                        src="/mcf_logo_final_transparent.png"
                                        alt="Meta Coast Financial"
                                        width={400}
                                        height={100}
                                        priority
                                        className="h-20 sm:h-24 w-auto object-contain drop-shadow-xl"
                                    />
                                </div>
                                
                                {/* 2. Headline */}
                                <h1 className="text-[36px] sm:text-[48px] lg:text-[54px] font-extrabold leading-[1.12] mb-6 text-white tracking-tight">
                                    The thing most people are never taught about protecting their money.
                                </h1>

                                {/* 3. Trust line under headline */}
                                <div className="mb-6">
                                    <p className="inline-flex items-center text-sm sm:text-[15px] font-medium tracking-wide text-brand-border bg-white/5 rounded-full px-4 py-1.5 border border-white/10">
                                        Meta Coast Financial — Licensed Advisors
                                    </p>
                                </div>

                                {/* 4. Short explanatory text */}
                                <p className="text-lg sm:text-[20px] text-blue-100/90 leading-relaxed mb-8 font-light">
                                    You&apos;ve worked hard to build your income. But most financial advice focuses only on growth — not protection when markets change.
                                    <br className="hidden sm:block" /><br className="hidden sm:block" />
                                    {" "}Some families structure their money differently so it can grow long-term while reducing downside risk.
                                </p>

                                {/* 5. Primary CTA */}
                                <div className="flex flex-col gap-3 mb-2 w-full max-w-sm">
                                    <button
                                        onClick={() => scrollTo('prequal')}
                                        className="btn-primary w-full text-[17px] py-[18px] px-8 shadow-2xl shadow-brand-accent/20 font-bold border-brand-accent/30 bg-white text-brand-navy hover:bg-brand-light hover:text-brand-navy"
                                        id="hero-cta-call"
                                    >
                                        See How This Strategy Works
                                    </button>
                                    <button
                                        onClick={handlePrimaryCTA}
                                        className="btn-outline w-full border-white/20 text-white/90 hover:bg-white/5 hover:text-white text-[15px] py-[16px] px-8 bg-black/10 backdrop-blur-sm"
                                        id="hero-cta-book"
                                    >
                                        Request a Strategy Review
                                    </button>
                                </div>

                                {/* 6. Trust Microcopy Under Button */}
                                <div className="text-left sm:max-w-md pl-1">
                                    <p className="text-[12px] sm:text-[13px] text-brand-border/70 font-medium">
                                        No obligation strategy review &bull; Takes about 5 minutes
                                    </p>
                                </div>
                            </div>

                            {/* Right Image Column */}
                            <div className="w-full lg:flex-[1.2] relative aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl border border-white/10 order-2 mt-2 lg:mt-0 opacity-90 hover:opacity-100 transition-opacity">
                                <div
                                    className="absolute inset-0 z-10 pointer-events-none"
                                    style={{
                                        background: 'linear-gradient(90deg, rgba(6,14,26,0.6) 0%, rgba(6,14,26,0.2) 50%, rgba(6,14,26,0.0) 100%)'
                                    }}
                                />
                                <Image
                                    src="/hero-financial-planning.webp"
                                    alt="Couple reviewing financial documents and laptop"
                                    fill
                                    className="object-cover"
                                    priority
                                    sizes="(max-width: 1024px) 100vw, 60vw"
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Immediate Value Sub-Hero Section                                */}
                {/* -------------------------------------------------------------- */}
                <section className="py-12 bg-white border-b border-brand-light">
                    <div className="section-container">
                         <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 max-w-5xl mx-auto">
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-brand-light/50 border border-brand-border/40">
                                <div className="w-10 h-10 rounded-full bg-brand-navy flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                                </div>
                                <div>
                                    <h3 className="font-bold text-brand-navy mb-1 leading-tight text-base">Reduce exposure to market downturns</h3>
                                </div>
                            </div>
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-brand-light/50 border border-brand-border/40">
                                <div className="w-10 h-10 rounded-full bg-brand-navy flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                </div>
                                <div>
                                    <h3 className="font-bold text-brand-navy mb-1 leading-tight text-base">Structure long-term tax-efficient income</h3>
                                </div>
                            </div>
                            <div className="flex items-start gap-4 p-4 rounded-xl bg-brand-light/50 border border-brand-border/40">
                                <div className="w-10 h-10 rounded-full bg-brand-navy flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                                </div>
                                <div>
                                    <h3 className="font-bold text-brand-navy mb-1 leading-tight text-base">Protect wealth for family and future planning</h3>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Who This Is Typically For                                       */}
                {/* -------------------------------------------------------------- */}
                <section className="py-16 sm:py-20 bg-white">
                    <div className="section-container flex flex-col items-center">
                        <div className="max-w-4xl w-full">
                            <p className="section-tag text-center">Fit</p>
                            <h2 className="text-3xl sm:text-4xl font-bold text-center mb-8 sm:mb-10">Who This Is Typically For</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                                <div className="bg-brand-light p-6 rounded-xl border border-brand-border flex items-start gap-4">
                                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                                        <svg className="w-5 h-5 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                    </div>
                                    <div>
                                        <h3 className="font-bold mb-1 text-brand-navy">Families planning long-term financial stability</h3>
                                        <p className="text-sm text-brand-muted">Looking to protect wealth across generations.</p>
                                    </div>
                                </div>
                                <div className="bg-brand-light p-6 rounded-xl border border-brand-border flex items-start gap-4">
                                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                                        <svg className="w-5 h-5 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                    </div>
                                    <div>
                                        <h3 className="font-bold mb-1 text-brand-navy">Working professionals</h3>
                                        <p className="text-sm text-brand-muted">Plans can be structured for as little as $3 a day.</p>
                                    </div>
                                </div>
                                <div className="bg-brand-light p-6 rounded-xl border border-brand-border flex items-start gap-4">
                                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                                        <svg className="w-5 h-5 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                    </div>
                                    <div>
                                        <h3 className="font-bold mb-1 text-brand-navy">Business owners</h3>
                                        <p className="text-sm text-brand-muted">Looking to diversify wealth outside of their primary business assets.</p>
                                    </div>
                                </div>
                                <div className="bg-brand-light p-6 rounded-xl border border-brand-border flex items-start gap-4">
                                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                                        <svg className="w-5 h-5 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                                    </div>
                                    <div>
                                        <h3 className="font-bold mb-1 text-brand-navy">Individuals</h3>
                                        <p className="text-sm text-brand-muted">Looking for alternatives to market-only strategies.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Pre-Qual Form (2-step wizard)                                   */}
                {/* -------------------------------------------------------------- */}
                <section id="prequal" ref={formSectionRef} className="py-16 sm:py-20 bg-brand-light scroll-mt-16">
                    <div className="section-container">
                        <div className="max-w-md mx-auto">
                            <p className="section-tag text-center">Let&apos;s Discuss</p>
                            <h2 className="text-3xl sm:text-4xl font-bold text-center mb-3">
                                {submitted ? 'You\'re on the list.' : 'Ready to see if this fits?'}
                            </h2>
                            <p className="text-brand-muted text-center mb-8 font-light max-w-[85%] mx-auto">
                                {submitted
                                    ? 'Choose a time below and we\'ll talk through your options.'
                                    : 'Tell us a bit about your situation to see if this strategy is a fit.'}
                            </p>

                            {!submitted ? (
                                <div className="card p-5 sm:p-8 shadow-lg shadow-brand-navy/5 border-t-4 border-t-brand-navy">
                                    <LeadForm
                                        onSuccess={() => {
                                            setSubmitted(true);
                                            router.push('/thank-you');
                                        }}
                                    />
                                </div>
                            ) : (
                                <div className="card p-8 text-center shadow-lg">
                                    <h3 className="text-xl font-bold mb-3 text-brand-navy">Redirecting...</h3>
                                    <p className="text-brand-muted mb-6 text-sm">
                                        Taking you to the next step.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* Section 1: Why This Approach Makes Sense                        */}
                {/* -------------------------------------------------------------- */}
                <section className="py-16 sm:py-20 bg-white">
                    <div className="section-container">
                        <p className="section-tag text-center">Structure</p>
                        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-10 sm:mb-14">Why This Approach Makes Sense</h2>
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
                <section className="py-16 sm:py-20 bg-brand-light">
                    <div className="section-container text-center">
                        <p className="section-tag">Expectations</p>
                        <h2 className="text-3xl sm:text-4xl font-bold mb-8 sm:mb-10">What Happens on the 15-Minute Call</h2>
                        <div className="max-w-3xl mx-auto flex flex-col md:flex-row gap-5 sm:gap-8 text-left mb-10 sm:mb-14">
                            <div className="flex-1 bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-brand-border">
                                <div className="text-brand-accent font-black text-2xl mb-2">01</div>
                                <h3 className="font-bold mb-2">Understand Your Situation</h3>
                                <p className="text-brand-muted text-sm">We&apos;ll review your current financial setup and what you&apos;re hoping to accomplish long-term.</p>
                            </div>
                            <div className="flex-1 bg-white p-6 rounded-2xl shadow-sm border border-brand-border">
                                <div className="text-brand-accent font-black text-2xl mb-2">02</div>
                                <h3 className="font-bold mb-2">Walk Through Possible Strategies</h3>
                                <p className="text-brand-muted text-sm">We&apos;ll show how structured protection and growth strategies can work around your numbers.</p>
                            </div>
                            <div className="flex-1 bg-white p-6 rounded-2xl shadow-sm border border-brand-border">
                                <div className="text-brand-accent font-black text-2xl mb-2">03</div>
                                <h3 className="font-bold mb-2">Decide If It Makes Sense</h3>
                                <p className="text-brand-muted text-sm">No pressure — simply determine if this approach fits your goals.</p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-4 max-w-sm mx-auto">
                            <button
                                onClick={() => scrollTo('prequal')}
                                className="btn-primary w-full text-lg py-4 font-bold"
                            >
                                See How This Strategy Works
                            </button>
                            <button
                                onClick={handlePrimaryCTA}
                                className="btn-outline w-full py-4 bg-white"
                            >
                                Request a Strategy Review
                            </button>
                            <div className="mt-1 text-center">
                                <p className="text-[12px] text-brand-muted/80 font-medium">
                                    No obligation strategy review &bull; Takes about 5 minutes
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* -------------------------------------------------------------- */}
                {/* FAQ                                                             */}
                {/* -------------------------------------------------------------- */}
                <section className="py-16 sm:py-20 bg-white">
                    <div className="section-container">
                        <div className="max-w-2xl mx-auto">
                            <p className="section-tag text-center">Questions</p>
                            <h2 className="text-3xl sm:text-4xl font-bold text-center mb-8 sm:mb-10">
                                Frequently asked questions
                            </h2>
                            <div className="card p-4 sm:p-8">
                                {FAQS.map((faq) => <FAQItem key={faq.q} q={faq.q} a={faq.a} />)}
                            </div>
                            <p className="mt-6 text-xs text-center text-brand-muted">
                                Educational purposes only. Not financial, tax, or legal advice.
                            </p>
                        </div>
                    </div>
                </section>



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
