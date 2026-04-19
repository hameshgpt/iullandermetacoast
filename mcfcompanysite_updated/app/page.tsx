import Link from 'next/link';
import { AgentLoginButton } from '@/components/ui/agent-login-button';
import Image from 'next/image';
import { ArrowRight, PhoneCall, ShieldCheck, Users, CheckCircle2, XOctagon, Briefcase, BarChart3, Globe2 } from "lucide-react";
import EliteHero from './components/EliteHero';
import AgentApplicationForm from "@/components/AgentApplicationForm";

export const metadata = {
  title: 'Meta Coast Financial | Life Insurance Brokerage',
  description: 'A life insurance brokerage built around inbound client flow. Meta Coast Financial directly routes high-intent inbound life insurance calls to active licensed producers.',
  alternates: {
    canonical: 'https://metacoastfinancial.com',
  },
};

export function Header({ variant }: { variant?: 'minimal' }) {
    if (variant === 'minimal') {
        return (
            <header className="sticky top-0 z-[60] w-full bg-white/95 backdrop-blur-2xl border-b border-black/[0.06] flex items-center h-[72px] md:h-[80px]">
                <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-12 w-full flex items-center justify-between">
                    <Link href="/" className="flex items-center group relative z-20">
                        <Image
                            src="/mcf_logo_final_transparent.png"
                            alt="Meta Coast Financial"
                            width={250}
                            height={54}
                            priority
                            className="h-[36px] md:h-[48px] w-auto object-contain transition-all duration-700 relative z-10"
                        />
                    </Link>
                    <div className="flex items-center z-20">
                        <AgentLoginButton variant="header" />
                    </div>
                </div>
            </header>
        );
    }

    return (
        <header className="sticky top-0 z-[60] w-full bg-white/95 backdrop-blur-2xl border-b border-black/[0.06] shadow-[0_10px_40px_-20px_rgba(15,42,68,0.05)] transition-all h-[80px] md:h-[96px] flex items-center">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-12 w-full flex items-center justify-between">
                <Link href="/" className="flex items-center group relative z-20">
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
                    <nav className="hidden xl:flex items-center gap-6 font-medium text-[16px] text-[#0F2A44]/80 tracking-wide">
                        <AgentLoginButton variant="header" />
                        <Link href="/apply" className="relative overflow-hidden bg-[#22A559] text-white px-10 py-[18px] rounded-[10px] transition-all duration-500 shadow-[0_8px_20px_-5px_rgba(34,165,89,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.7),inset_0_1px_1px_rgba(255,255,255,0.3)] hover:-translate-y-[2px] hover:bg-[#1a8546] font-bold flex items-center gap-2 group">
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out skew-x-12"></div>
                            <span className="relative z-10 drop-shadow-sm tracking-wide">Apply Now</span>
                        </Link>
                    </nav>
                    <div className="xl:hidden flex items-center gap-3">
                        <AgentLoginButton variant="mobile" />
                        <Link href="/apply" className="flex relative overflow-hidden bg-[#22A559] text-white px-5 py-2.5 h-10 rounded-lg transition-all duration-300 shadow-[0_10px_20px_-5px_rgba(34,165,89,0.4)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.6)] hover:bg-[#1a8546] font-bold items-center justify-center group active:scale-95">
                        <span className="relative z-10 text-[14px]">Apply Now</span>
                        </Link>
                    </div>
                </div>
            </div>
        </header>
    );
}

export function Footer() {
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
                        <p className="text-[18px] md:text-[22px] lg:text-[26px] leading-[1.8] text-[#FAFAFA]/70 font-light tracking-wide border-l-[3px] md:border-l-[4px] border-[#22A559] pl-5 md:pl-8 ml-1 md:ml-2">
                            Meta Coast Financial operates as an independent insurance agency. We actively recruit, route inbound flow, and align licensed producers for consistent production.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-32 xl:gap-48 pt-12">
                        <div>
                            <h4 className="text-white font-black mb-14 tracking-[0.3em] uppercase text-[16px] opacity-100 border-b-2 border-white/10 pb-6">Action</h4>
                            <div className="flex flex-col gap-10 text-[21px] font-bold">
                                <Link href="/" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Home
                                </Link>
                                <Link href="/apply" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">
                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Apply Now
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
                        Built for Serious Producers
                    </p>
                </div>
            </div>
        </footer>
    );
}

function ProductionEnvironment() {
    return (
        <section id="opportunity" className="py-20 sm:py-32 md:py-40 bg-gradient-to-br from-[#0F2A44] to-[#06121D] text-white relative isolate overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(34,165,89,0.1),transparent_40%)]" />
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 flex flex-col lg:flex-row items-center gap-16 lg:gap-24">
                <div className="flex-1">
                    <h2 className="text-[52px] sm:text-[68px] font-black mb-10 tracking-tight drop-shadow-sm">Built for People Who Want to Produce</h2>
                    <div className="text-[24px] leading-[1.8] text-white/70 font-light border-l-[3px] border-[#22A559] pl-8 space-y-6">
                        <p>This is for people who want to work.</p>
                        <p>If you can follow structure, stay active, and handle real conversations every day, there is real opportunity here.</p>
                        <p>You are not building everything on your own, and you are not stuck chasing leads all day.</p>
                    </div>
                </div>
                
                <div className="flex-[0.8] w-full bg-white/5 border border-white/10 rounded-[2rem] md:rounded-[3rem] p-12 md:p-16 backdrop-blur-xl shadow-[0_30px_80px_rgba(0,0,0,0.5)] relative group section-stack">
                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent rounded-[2rem] md:rounded-[3rem] opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
                    <div className="text-[20px] font-black text-[#22A559] mb-8">
                        What You Get
                    </div>
                    
                    <ul className="space-y-6">
                        {[
                            "Inbound call flow",
                            "CRM and dialer support",
                            "Structured follow-up",
                            "Clear production expectations"
                        ].map((item, i) => (
                            <li key={i} className="flex items-center gap-4 border-b border-white/10 pb-6 last:border-0 last:pb-0">
                                <span className="text-[20px] text-white/80 font-medium">{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}

function SystemBreakdown() {
    const systems = [
        { title: "Inbound Call Flow", desc: "We route inbound life insurance calls into the system so you can focus on conversations instead of chasing leads.", icon: <PhoneCall className="w-8 h-8"/> },
        { title: "CRM + Dialer System", desc: "You work inside a setup built for follow-up, tracking, and daily activity.", icon: <Globe2 className="w-8 h-8"/> },
        { title: "Proven Sales Process", desc: "There is a process to follow. You are not guessing your way through it.", icon: <BarChart3 className="w-8 h-8"/> },
        { title: "Agent Support", desc: "Training, leadership, and accountability are part of the environment.", icon: <Users className="w-8 h-8"/> },
        { title: "Performance Environment", desc: "This is for people who want to work and produce consistently.", icon: <Briefcase className="w-8 h-8"/> },
    ];

    return (
        <section className="py-20 sm:py-32 lg:py-40 bg-[#FAFAFA]">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14">
                <div className="mb-16 md:mb-24 text-center">
                    <div className="inline-block text-[#22A559] font-black text-[15px] tracking-[0.3em] uppercase mb-8 opacity-100 drop-shadow-sm border-b-2 border-[#22A559]/30 pb-2">How It Works</div>
                    <h2 className="text-[52px] sm:text-[72px] font-black mb-10 text-[#0F2A44] tracking-tight drop-shadow-sm">Stop Prospecting.<br/>Start Producing.</h2>
                    <div className="max-w-3xl mx-auto text-[#0F2A44]/70 text-[24px] leading-[1.75] font-light tracking-wide space-y-6">
                        <p>We route inbound life insurance calls into the system so agents can focus on talking to people, following up, and writing business.</p>
                        <p>No cold prospecting. No building everything from scratch.</p>
                    </div>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-10 section-stack">
                    {systems.map((sys, i) => (
                        <div key={i} className="bg-white p-8 md:p-14 rounded-[2rem] border border-gray-200/80 shadow-[0_20px_50px_-15px_rgba(15,42,68,0.06)] hover:shadow-[0_40px_80px_-15px_rgba(15,42,68,0.12)] transition-all duration-500 hover:-translate-y-2 group">
                            <div className="w-16 h-16 rounded-2xl border border-gray-200 flex items-center justify-center mb-8 text-[#22A559] bg-white group-hover:bg-[#22A559] group-hover:border-[#22A559] group-hover:text-white transition-all duration-500 shadow-sm">
                                {sys.icon}
                            </div>
                            <h3 className="text-[26px] font-black text-[#0F2A44] mb-4 tracking-tight">{sys.title}</h3>
                            <p className="text-[#0F2A44]/70 text-[18px] leading-[1.7] font-medium">{sys.desc}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function Filters() {
    return (
        <section className="py-20 sm:py-32 lg:py-40 bg-white overflow-hidden relative">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 grid lg:grid-cols-2 gap-16 xl:gap-24 section-stack">
                <div className="bg-[#FAFAFA] border border-gray-200 p-10 md:p-16 sm:p-24 rounded-[2rem] md:rounded-[3rem] shadow-[0_20px_50px_-15px_rgba(15,42,68,0.05)] border-t-[8px] border-t-[#22A559]">
                    <h3 className="text-[36px] md:text-[42px] font-black text-[#0F2A44] mb-12 tracking-tight">Who This Is For</h3>
                    <ul className="space-y-6 md:space-y-8">
                        {[
                            "Licensed life insurance agents",
                            "People willing to get licensed quickly",
                            "People comfortable in a performance-based role",
                            "People who want structure and consistency"
                        ].map((item, i) => (
                            <li key={i} className="flex items-start gap-4">
                                <CheckCircle2 className="w-8 h-8 text-[#22A559] flex-shrink-0 mt-1" />
                                <span className="text-[18px] md:text-[20px] text-[#0F2A44]/80 leading-[1.6] font-medium">{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="bg-[#FAFAFA] border border-gray-200 p-10 md:p-16 sm:p-24 rounded-[2rem] md:rounded-[3rem] shadow-[0_20px_50px_-15px_rgba(15,42,68,0.05)] border-t-[8px] border-t-[#0F2A44]">
                    <h3 className="text-[36px] md:text-[42px] font-black text-[#0F2A44] mb-12 tracking-tight">Who This Is Not For</h3>
                    <ul className="space-y-6 md:space-y-8">
                        {[
                            "Anyone looking for a base salary or hourly role",
                            "People unwilling to follow structure",
                            "Anyone expecting leads to close themselves",
                            "Part-time or hobby-level participants",
                            "People who do not want accountability"
                        ].map((item, i) => (
                            <li key={i} className="flex items-start gap-4">
                                <XOctagon className="w-8 h-8 text-[#0F2A44]/40 flex-shrink-0 mt-1" />
                                <span className="text-[18px] md:text-[20px] text-[#0F2A44]/80 leading-[1.6] font-medium">{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}

function Trust() {
    return (
        <section className="py-20 sm:py-32 lg:py-40 bg-gradient-to-b from-[#FAFAFA] to-white border-t border-gray-200/60 relative">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 text-center relative z-10">
                <h2 className="text-[52px] sm:text-[72px] font-black mb-20 md:mb-32 text-[#0F2A44] tracking-tight drop-shadow-sm">What Agents Say</h2>
                <div className="grid lg:grid-cols-3 gap-8 md:gap-10 text-left max-w-[1400px] mx-auto section-stack">
                    {[
                        {
                            quote: "I’m spending more time talking to people and less time trying to find them.",
                            author: "Senior Producing Agent"
                        },
                        {
                            quote: "The biggest difference is the structure. You know what to do every day.",
                            author: "Managing Director"
                        },
                        {
                            quote: "If you can work and stay consistent, it’s a much better setup than trying to do everything on your own.",
                            author: "Licensed Agent"
                        }
                    ].map((testimonial, i) => (
                        <div key={i} className="bg-gradient-to-br from-[#ffffff] via-[#ffffff] to-[#f4f9f6] p-8 md:p-12 rounded-[3rem] border border-gray-200/80 shadow-[0_30px_70px_-15px_rgba(15,42,68,0.1),0_0_0_1px_rgba(255,255,255,1)_inset] transition-all duration-700 hover:-translate-y-5 group relative overflow-hidden flex flex-col justify-between h-full">
                            <div className="absolute top-0 inset-x-0 h-[4px] bg-gradient-to-r from-transparent via-[#22A559]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                            
                            <div className="relative z-10 flex flex-col h-full">
                                <p className="text-[#0F2A44] leading-[1.75] mb-12 md:mb-20 text-[20px] md:text-[22px] font-bold tracking-tight relative drop-shadow-sm flex-grow pt-4">
                                    <span className="absolute -top-10 -left-6 text-[80px] text-gray-200/60 select-none font-serif leading-none">&quot;</span>
                                    {testimonial.quote}
                                </p>
                                <div className="flex items-center gap-6">
                                    <div className="w-16 h-16 md:w-20 md:h-20 rounded-[1.25rem] bg-gradient-to-br from-[#f0f9f4] to-white border border-[#22A559]/40 flex items-center justify-center shadow-[inset_0_2px_15px_rgba(34,165,89,0.1),0_10px_25px_rgba(0,0,0,0.04)] group-hover:border-[#22A559] transition-all duration-500 group-hover:shadow-[inset_0_2px_20px_rgba(34,165,89,0.25),0_15px_35px_rgba(34,165,89,0.25)]">
                                        <span className="text-[#22A559] font-black text-3xl drop-shadow-md">{testimonial.author.charAt(0)}</span>
                                    </div>
                                    <div>
                                        <div className="font-black text-[#0F2A44] tracking-tight text-[20px] md:text-[24px] drop-shadow-sm">{testimonial.author}</div>
                                        <div className="text-[14px] md:text-[16px] text-[#0F2A44]/60 font-black uppercase tracking-[0.25em] mt-2">Meta Coast Financial</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function FinalClose() {
    return (
        <section className="py-20 md:py-40 bg-gradient-to-b from-[#FAFAFA] to-white text-center px-6 md:px-10 border-t border-gray-200">
            <h2 className="text-[42px] sm:text-[64px] font-black text-[#0F2A44] tracking-tight mb-6 drop-shadow-sm">
                If This Sounds Like the Kind of Opportunity You Want, Apply Now.
            </h2>
            <p className="text-[22px] text-[#0F2A44]/60 font-medium mb-14 max-w-2xl mx-auto">
                We’re looking for agents who want to work inside a real system and make the most of real inbound opportunity.
            </p>
            <Link
                href="/apply"
                className="inline-block bg-[#0F2A44] text-white font-bold text-[24px] px-16 py-8 rounded-[1.5rem] shadow-[0_20px_40px_rgba(15,42,68,0.4)] hover:shadow-[0_30px_60px_rgba(15,42,68,0.6)] hover:-translate-y-2 transition-all duration-500 border border-[#0F2A44]"
            >
                Apply Now
            </Link>
        </section>
    );
}

export function ApplicationSection() {
    return (
        <section className="py-20 sm:py-32 bg-gradient-to-b from-[#FAFAFA] to-white border-t border-gray-200">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14">
                <div className="text-center mb-16">
                    <h2 className="text-[52px] sm:text-[72px] font-black mb-6 text-[#0F2A44] tracking-tight drop-shadow-sm">Apply to Join the Team</h2>
                    <p className="text-[22px] text-[#0F2A44]/60 font-light tracking-wide max-w-2xl mx-auto">Submit your information and our team will reach out to see if it makes sense to move forward.</p>
                </div>
                
                <div className="max-w-3xl mx-auto mb-10 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-4 sm:gap-8 bg-white/60 p-6 rounded-[1.5rem] border border-gray-200 shadow-sm">
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559]"/><span className="font-bold text-[#0F2A44] tracking-wide text-[15px]">Takes 2 minutes</span></div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559]"/><span className="font-bold text-[#0F2A44] tracking-wide text-[15px]">Speak with our team</span></div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559]"/><span className="font-bold text-[#0F2A44] tracking-wide text-[15px]">No commitment</span></div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559]"/><span className="font-bold text-[#0F2A44] tracking-wide text-[15px]">Inbound calls. No cold prospecting.</span></div>
                </div>
                
                <div className="max-w-3xl mx-auto bg-white p-8 sm:p-14 rounded-[2rem] md:rounded-[3rem] shadow-[0_20px_50px_-15px_rgba(15,42,68,0.05)] border border-gray-200">
                    <AgentApplicationForm />
                </div>
            </div>
        </section>
    );
}

export default function HomePage() {
    return (
        <main className="bg-gradient-to-b from-[#FAFAFA] to-white text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white overflow-hidden">
            <style dangerouslySetInnerHTML={{__html: `
                .section-stack > * + * {
                    margin-top: 16px;
                }
                @media (min-width: 768px) {
                    .section-stack > * + * {
                        margin-top: 0px;
                    }
                }
            `}} />
            <Header />
            <EliteHero logoSrc="/mcf_logo_final_transparent.png" />
            <ProductionEnvironment />
            <SystemBreakdown />
            <Filters />
            <Trust />
            <FinalClose />
            <Footer />
        </main>
    );
}
