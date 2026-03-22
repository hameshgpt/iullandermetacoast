import type { Metadata } from 'next';
import Link from 'next/link';
import { AgentLoginButton } from '@/components/ui/agent-login-button';
import Image from 'next/image';
import { ArrowRight, ShieldCheck, CheckCircle2, Zap, Target } from "lucide-react";

export const metadata: Metadata = {
  title: 'Meta Coast Financial | About',
  description: 'Learn about Meta Coast Financial, a life insurance brokerage focused on policy review, IUL, term life, final expense, and precise coverage placement.',
};

function Header() {
    return (
        <header className="sticky top-0 z-[60] w-full bg-white/95 backdrop-blur-2xl border-b border-black/[0.06] shadow-[0_10px_40px_-20px_rgba(15,42,68,0.05)] transition-all h-[80px] md:h-[96px] flex items-center">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-12 w-full flex items-center justify-between">
                <Link href="/" className="flex items-center group relative">
                    <div className="absolute inset-x-0 bottom-0 h-10 bg-white/60 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                    <Image
                        src="/mcf_logo_final_transparent.png"
                        alt="Meta Coast Financial"
                        width={300}
                        height={64}
                        priority
                        className="h-[44px] md:h-[56px] lg:h-[64px] w-auto object-contain transition-all duration-700 group-hover:scale-[1.02] drop-shadow-[0_2px_8px_rgba(15,42,68,0.05)] relative z-10"
                    />
                </Link>
                <div className="flex items-center gap-4 md:gap-6 z-20">
                    <nav className="hidden xl:flex items-center gap-12 font-medium text-[16px] text-[#0F2A44]/80 tracking-wide">
                        <Link href="/" className="hover:text-[#22A559] transition-colors duration-300 relative group pb-1">
                            Home
                            <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#22A559] scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-500 ease-out"></span>
                        </Link>
                        <Link href="/about" className="hover:text-[#22A559] transition-colors duration-300 relative group pb-1">
                            About
                            <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#22A559] scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-500 ease-out"></span>
                        </Link>
                        <Link href="/services" className="hover:text-[#22A559] transition-colors duration-300 relative group pb-1">
                            Services
                            <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#22A559] scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-500 ease-out"></span>
                        </Link>
                        <Link href="/careers" className="hover:text-[#22A559] transition-colors duration-300 relative group pb-1">
                            Careers
                            <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#22A559] scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-500 ease-out"></span>
                        </Link>
                        <AgentLoginButton variant="header" />
                        <Link href="/get-started" className="relative overflow-hidden bg-[#22A559] text-white px-10 py-[18px] rounded-[10px] transition-all duration-500 shadow-[0_8px_20px_-5px_rgba(34,165,89,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.7),inset_0_1px_1px_rgba(255,255,255,0.3)] hover:-translate-y-[2px] hover:bg-[#1a8546] font-bold flex items-center gap-2 group">
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out skew-x-12"></div>
                            <span className="relative z-10 drop-shadow-sm tracking-wide">Get Started</span>
                        </Link>
                    </nav>
                    <div className="xl:hidden flex items-center gap-3">
                        <AgentLoginButton variant="mobile" />
                        <Link href="/get-started" className="flex relative overflow-hidden bg-[#22A559] text-white px-5 py-2.5 rounded-lg transition-all duration-300 shadow-[0_10px_20px_-5px_rgba(34,165,89,0.4)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.6)] hover:bg-[#1a8546] font-bold items-center justify-center group active:scale-95">
                        <span className="relative z-10 text-[14px]">Get Started</span>
                        </Link>
                    </div>
                </div>
            </div>
        </header>
    );
}

function Footer() {
    return (
        <footer className="bg-[#02070D] text-white/50 pt-32 md:pt-44 lg:pt-56 pb-16 md:pb-24 border-t border-white/10 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[800px] bg-[radial-gradient(ellipse_at_top,rgba(15,42,68,0.7)_0%,transparent_70%)] opacity-90 pointer-events-none mix-blend-screen"></div>
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#22A559]/30 to-transparent"></div>
            
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 relative z-10">
                <div className="flex flex-col xl:flex-row justify-between items-start gap-20 md:gap-32 mb-28 md:mb-40">
                    <div className="max-w-3xl">
                         <Image
                            src="/mcf_logo_final_transparent.png"
                            alt="Meta Coast Financial Institutional Seal"
                            width={1600}
                            height={400}
                            className="h-[120px] sm:h-[180px] lg:h-[280px] w-auto object-contain object-left opacity-100 mb-10 lg:mb-16 filter brightness-[3] saturate-0 drop-shadow-[0_0_50px_rgba(255,255,255,0.15)]"
                        />
                        <p className="text-[18px] md:text-[22px] lg:text-[26px] leading-[1.8] text-[#FAFAFA]/50 font-light tracking-wide border-l-[3px] md:border-l-[4px] border-white/10 pl-5 md:pl-8 ml-1 md:ml-2">
                            A life insurance brokerage built around inbound client flow, policy review, and precision coverage placement.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-32 xl:gap-48 pt-12">
                        <div>
                            <h4 className="text-white font-black mb-14 tracking-[0.3em] uppercase text-[16px] opacity-100 border-b-2 border-white/10 pb-6">Company</h4>
                            <div className="flex flex-col gap-10 text-[21px] font-bold">
                                <Link href="/" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Home
                                </Link>
                                <Link href="/about" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> About
                                </Link>
                                <Link href="/services" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Services
                                </Link>
                                <Link href="/careers" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Careers
                                </Link>
                                <AgentLoginButton variant="footer" />
                            </div>
                        </div>
                        <div>
                            <h4 className="text-white font-black mb-14 tracking-[0.3em] uppercase text-[16px] opacity-100 border-b-2 border-white/10 pb-6">Legal</h4>
                            <div className="flex flex-col gap-10 text-[21px] font-bold">
                                <Link href="/privacy" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Privacy Policy
                                </Link>
                                <Link href="/terms" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Terms of Engagement
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div className="pt-12 md:pt-20 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-8 md:gap-12 text-[14px] md:text-[18px] text-[#FAFAFA]/40 font-bold tracking-[0.15em] md:tracking-widest uppercase text-center md:text-left">
                    <p>© {new Date().getFullYear()} Meta Coast Financial. All Corporate Rights Reserved.</p>
                    <p className="flex items-center gap-4 md:gap-6 tracking-[0.2em] md:tracking-[0.3em] text-[#FAFAFA]/60 font-black">
                        <span className="flex h-2.5 w-2.5 md:h-3 md:w-3 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22A559] opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 md:h-3 md:w-3 bg-[#22A559] shadow-[0_0_15px_rgba(34,165,89,1)]"></span>
                        </span>
                        Engineered for Production
                    </p>
                </div>
            </div>
        </footer>
    );
}

function AboutHero() {
    return (
        <section className="relative isolate overflow-hidden bg-[#03162B] text-white py-32 sm:py-48">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(34,165,89,0.08),transparent_60%),linear-gradient(180deg,#03162B_0%,#010912_100%)]" />
            <div className="absolute inset-0 opacity-[0.04] [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:64px_64px]" />
            <div className="relative mx-auto max-w-7xl px-6 lg:px-14 text-center z-10">
                <h1 className="mx-auto max-w-5xl text-5xl font-black tracking-tight text-white sm:text-7xl xl:text-8xl drop-shadow-sm mb-10">
                    A Life Insurance Brokerage<br />Built for Precision.
                </h1>
                <p className="mx-auto max-w-3xl text-[22px] sm:text-[26px] leading-[1.7] text-[#FAFAFA]/70 font-light border-l-[3px] border-[#22A559] pl-6 text-left">
                    Meta Coast Financial is built around policy review, precise coverage placement, and a disciplined approach to life insurance solutions.
                </p>
                <div className="mt-16 flex flex-col sm:flex-row justify-center items-center gap-6">
                    <Link
                        href="/get-started"
                        className="inline-flex justify-center items-center rounded-[1.25rem] bg-[#22A559] px-14 py-7 text-[20px] font-bold text-white transition-all duration-500 hover:bg-[#1d8f4d] shadow-[0_20px_40px_-10px_rgba(34,165,89,0.4),inset_0_1px_2px_rgba(255,255,255,0.3)] hover:shadow-[0_30px_60px_-10px_rgba(34,165,89,0.6),inset_0_1px_2px_rgba(255,255,255,0.4)] hover:-translate-y-2 border border-[#26b864] w-full sm:w-auto"
                    >
                        Start Policy Review
                        <ArrowRight className="ml-3 w-6 h-6" />
                    </Link>
                    <Link
                        href="/careers"
                        className="inline-flex justify-center items-center rounded-[1.25rem] bg-white/5 px-14 py-7 text-[20px] font-bold text-white transition-all duration-500 hover:bg-white/10 hover:-translate-y-2 border border-white/10 w-full sm:w-auto"
                    >
                        View Careers
                    </Link>
                </div>
            </div>
            <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        </section>
    );
}

function CompanyPositioning() {
    return (
        <section className="py-24 sm:py-20 md:py-32 bg-white">
            <div className="max-w-[1000px] mx-auto px-10 lg:px-14 text-center">
                <h2 className="text-[42px] sm:text-[56px] font-black text-[#0F2A44] tracking-tight mb-10 drop-shadow-sm">Focused on Protection.<br/>Built for Clarity.</h2>
                <p className="text-[22px] sm:text-[26px] leading-[1.8] text-[#0F2A44]/70 font-light">
                    Meta Coast Financial specializes in life insurance solutions designed around clarity, client fit, and efficient placement. The firm&apos;s focus remains on policy review, structured recommendations, and disciplined execution across IUL, term life, and final expense.
                </p>
            </div>
        </section>
    );
}

function WhatDefines() {
    const standards = [
        {
            icon: <ShieldCheck className="w-10 h-10" />,
            title: "Life Insurance Focus",
            desc: "A brokerage model centered on life insurance solutions rather than broad financial products"
        },
        {
            icon: <Target className="w-10 h-10" />,
            title: "Inbound Client Flow",
            desc: "A client acquisition model built around policy review and high-intent inbound client flow"
        },
        {
            icon: <Zap className="w-10 h-10" />,
            title: "Disciplined Execution",
            desc: "A process designed to move from review to recommendation to placement with clarity"
        }
    ];

    return (
        <section className="py-16 sm:py-24 lg:py-32 bg-[#FAFAFA] relative border-y border-gray-200/60">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14">
                <div className="grid md:grid-cols-3 gap-10 lg:gap-14">
                    {standards.map((std, i) => (
                        <div key={i} className="group bg-white p-14 sm:p-16 rounded-[1.5rem] md:rounded-[2.5rem] border border-gray-200/80 shadow-[0_20px_50px_-15px_rgba(15,42,68,0.04)] hover:shadow-[0_45px_100px_-15px_rgba(15,42,68,0.08)] transition-all duration-700 hover:-translate-y-4 relative overflow-hidden">
                            <div className="absolute top-0 inset-x-0 h-[4px] bg-gradient-to-r from-transparent via-[#22A559]/40 to-transparent scale-x-0 group-hover:scale-x-100 transition-transform duration-700"></div>
                            <div className="w-24 h-24 rounded-[1.5rem] bg-gradient-to-br from-[#FAFAFA] to-[#F1F5F9] border border-gray-100 flex items-center justify-center mb-10 text-[#22A559] group-hover:bg-[#22A559] group-hover:text-white transition-all duration-500 shadow-sm">
                                {std.icon}
                            </div>
                            <h3 className="text-[30px] font-black text-[#0F2A44] mb-6 tracking-tight drop-shadow-sm">{std.title}</h3>
                            <p className="text-[#0F2A44]/70 text-[19px] leading-[1.7] font-light">{std.desc}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function OperatingPhilosophy() {
    return (
        <section className="py-20 sm:py-32 md:py-40 bg-gradient-to-b from-[#0F2A44] to-[#040C14] text-white">
            <div className="max-w-[1000px] mx-auto px-10 lg:px-14 text-center">
                <h2 className="text-[48px] sm:text-[64px] font-black tracking-tight mb-12 drop-shadow-sm">Structured for Clarity, Speed, and Trust.</h2>
                <div className="border-l-[4px] border-[#22A559] pl-10 text-left mx-auto">
                    <p className="text-[24px] leading-[1.8] text-white/80 font-light tracking-wide">
                        Meta Coast Financial is designed to support efficient life insurance review, clear recommendations, and smooth placement. The company&apos;s operating model prioritizes structure, responsiveness, and a clear process for both clients and agents.
                    </p>
                </div>
            </div>
        </section>
    );
}

function WhyItMatters() {
    const matters = [
        {
            title: "Clear Recommendations",
            desc: "A focused brokerage model leads to more direct and relevant guidance"
        },
        {
            title: "Better Client Experience",
            desc: "A more disciplined process reduces confusion and improves decision-making"
        },
        {
            title: "Stronger Agent Support",
            desc: "A focused process creates more consistency across review, communication, and placement"
        }
    ];

    return (
        <section className="py-20 sm:py-32 lg:py-40 bg-white border-b border-gray-200">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 text-center">
                <h2 className="text-[48px] sm:text-[60px] font-black text-[#0F2A44] tracking-tight mb-20 drop-shadow-sm">Why Focus Matters.</h2>
                <div className="grid md:grid-cols-3 gap-8">
                    {matters.map((m, i) => (
                        <div key={i} className="bg-[#FAFAFA] border border-gray-200 p-12 rounded-[2rem] hover:shadow-[0_20px_40px_-15px_rgba(15,42,68,0.06)] transition-all duration-300 group">
                            <div className="flex items-center justify-center w-16 h-16 rounded-xl bg-white border border-gray-100 flex-shrink-0 mb-8 mx-auto shadow-sm group-hover:scale-110 group-hover:border-[#22A559]/30 transition-transform duration-500">
                                <CheckCircle2 className="w-8 h-8 text-[#22A559]" />
                            </div>
                            <h3 className="text-[26px] font-black text-[#0F2A44] mb-4 tracking-tight">{m.title}</h3>
                            <p className="text-[#0F2A44]/70 text-[18px] leading-[1.7] font-medium max-w-[280px] mx-auto">{m.desc}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function FinalClose() {
    return (
        <section className="py-20 md:py-40 bg-gradient-to-b from-[#FAFAFA] to-white text-center px-10 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[40%] h-[400px] bg-[radial-gradient(ellipse_at_top_right,rgba(34,165,89,0.04)_0%,transparent_60%)] pointer-events-none" />
            <div className="max-w-[800px] mx-auto relative z-10">
                <h2 className="text-[48px] sm:text-[64px] font-black text-[#0F2A44] tracking-tight mb-10 drop-shadow-sm">
                    Start with a Clear Review.
                </h2>
                <p className="text-[#0F2A44]/60 text-[24px] font-light leading-[1.7] mb-16">
                    Begin with a structured look at your current life insurance coverage and next-step options.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
                    <Link
                        href="/get-started"
                        className="inline-flex justify-center bg-[#22A559] text-white font-bold text-[22px] px-14 py-7 rounded-[1.5rem] shadow-[0_20px_40px_rgba(34,165,89,0.3)] hover:shadow-[0_30px_60px_rgba(34,165,89,0.5)] hover:-translate-y-2 transition-all duration-500 border border-[#26b864] w-full sm:w-auto"
                    >
                        Start Policy Review
                    </Link>
                    <Link
                        href="/careers"
                        className="inline-flex justify-center bg-white text-[#0F2A44] font-bold text-[22px] px-14 py-7 rounded-[1.5rem] shadow-[0_15px_30px_rgba(15,42,68,0.05)] hover:shadow-[0_25px_50px_rgba(15,42,68,0.1)] hover:-translate-y-2 transition-all duration-500 border border-gray-200 w-full sm:w-auto"
                    >
                        Explore Careers
                    </Link>
                </div>
            </div>
        </section>
    );
}

export default function AboutPage() {
    return (
        <main className="bg-white text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white">
            <Header />
            <AboutHero />
            <CompanyPositioning />
            <WhatDefines />
            <OperatingPhilosophy />
            <WhyItMatters />
            <FinalClose />
            <Footer />
        </main>
    );
}
