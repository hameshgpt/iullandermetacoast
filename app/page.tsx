import Link from 'next/link';
import { AgentLoginButton } from '@/components/ui/agent-login-button';
import Image from 'next/image';
import { ArrowRight, PhoneCall, ShieldCheck, Users } from "lucide-react";
import EliteHero from './components/EliteHero';

function Header() {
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



function Authority() {
    return (
        <section className="py-20 md:py-32 lg:py-48 bg-gradient-to-b from-[#FAFAFA] to-[#F1F5F9] relative z-20">
            {/* Soft top gradient mapping to hero */}
            <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-[#03162B]/5 to-transparent mix-blend-multiply pointer-events-none"></div>
            
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 text-center">
                <div className="inline-block text-[#22A559] font-black text-[15px] tracking-[0.3em] uppercase mb-8 opacity-100 drop-shadow-sm border-b-2 border-[#22A559]/30 pb-2">Corporate Authority</div>
                <h2 className="text-[48px] sm:text-[64px] xl:text-[76px] font-black mb-10 text-[#0F2A44] tracking-tight drop-shadow-sm">Precision Protection</h2>
                <p className="max-w-[760px] mx-auto text-[#0F2A44]/60 text-[22px] sm:text-[24px] mb-32 leading-[1.8] font-light">A life insurance brokerage built around inbound client flow, policy review, and precision coverage placement.</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
                    {[
                        { title: "Indexed Universal Life", desc: "Tax-advantaged growth with downside protection and flexible access to capital" },
                        { title: "Term Life Insurance", desc: "High-capacity protection designed for defined income and liability windows" },
                        { title: "Final Expense", desc: "Simplified coverage ensuring end-of-life obligations are handled without disruption" },
                        { title: "Policy Review", desc: "Structured analysis of existing coverage to identify inefficiencies and optimize performance" }
                    ].map((item, i) => (
                        <div key={i} className="relative group bg-gradient-to-br from-[#ffffff] via-[#ffffff] to-[#f4f9f6] p-16 rounded-[2rem] border border-gray-200/80 shadow-[0_20px_50px_-15px_rgba(15,42,68,0.06),0_4px_15px_-4px_rgba(0,0,0,0.03),inset_0_3px_5px_rgba(255,255,255,1)] hover:shadow-[0_40px_80px_-15px_rgba(15,42,68,0.15),0_10px_25px_-4px_rgba(34,165,89,0.1),inset_0_3px_5px_rgba(255,255,255,1)] hover:-translate-y-4 transition-all duration-700 text-left overflow-hidden">
                            {/* Inner Top Lighting / Accent Edge */}
                            <div className="absolute top-0 inset-x-0 h-[4px] bg-gradient-to-r from-transparent via-[#22A559] to-transparent opacity-[0.85]"></div>
                            
                            {/* Accent line detail (Left side on hover) */}
                            <div className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#22A559]/40 to-transparent scale-y-0 group-hover:scale-y-100 origin-top transition-transform duration-700"></div>
                            
                            {/* Directional Glow from top-left */}
                            <div className="absolute top-0 left-0 w-48 h-48 bg-[radial-gradient(circle_at_top_left,rgba(34,165,89,0.06)_0%,transparent_70%)] opacity-0 group-hover:opacity-100 transition-opacity duration-700 mix-blend-multiply"></div>
                            
                            <div className="relative z-10 pt-4">
                                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#0F2A44]/5 to-[#0F2A44]/[0.02] flex items-center justify-center mb-10 border border-[#0F2A44]/15 group-hover:bg-gradient-to-br group-hover:from-[#22A559]/10 group-hover:to-[#22A559]/5 group-hover:border-[#22A559]/40 transition-all duration-700 shadow-[inset_0_2px_10px_rgba(0,0,0,0.02)] group-hover:shadow-[inset_0_2px_15px_rgba(34,165,89,0.05),0_10px_20px_rgba(34,165,89,0.1)]">
                                    <div className="text-[#0F2A44] group-hover:text-[#22A559] font-black text-3xl transition-colors duration-700 drop-shadow-sm">{`0${i+1}`}</div>
                                </div>
                                
                                <div className="text-[#0F2A44] font-black text-[30px] mb-6 tracking-tight group-hover:text-[#22A559] transition-colors duration-500 drop-shadow-sm">{item.title}</div>
                                <p className="text-[#0F2A44]/70 leading-[1.8] font-medium text-[17px] tracking-wide">{item.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function Opportunity() {
    return (
        <section id="opportunity" className="py-24 sm:py-40 lg:py-56 bg-gradient-to-b from-white to-[#FAFAFA] border-y border-gray-200/50 overflow-hidden relative">
            {/* Ambient global background light */}
            <div className="absolute right-0 top-0 w-[60%] h-full bg-[radial-gradient(ellipse_at_right,rgba(34,165,89,0.02)_0%,transparent_70%)] opacity-100 pointer-events-none mix-blend-multiply"></div>
            
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14">
                <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 xl:gap-32 items-center">
                    <div className="order-2 lg:order-1 relative z-10 pr-8">
                        <div className="inline-block text-[#22A559] font-black text-[15px] tracking-[0.3em] uppercase mb-10 opacity-100 drop-shadow-sm border-b-2 border-[#22A559]/30 pb-2">Systems & Infrastructure</div>
                        <h2 className="text-[52px] sm:text-[72px] xl:text-[80px] leading-[1.05] font-black mb-12 text-[#0F2A44] tracking-tight drop-shadow-sm">Built for Immediate Production</h2>
                        <p className="text-[#0F2A44]/70 mb-20 text-[24px] leading-[1.75] max-w-[580px] font-light tracking-wide border-l-[3px] border-gray-200 pl-6">Stop prospecting. We route high-intent inbound life insurance clients directly into your workflow so you can focus on conversations instead of sourcing.</p>
                        
                        <ul className="space-y-10 mb-24">
                            {[
                                "Inbound Call Routing",
                                "High-Intent Life Insurance Clients",
                                "CRM + Dialer Alignment",
                                "Proven Sales Process",
                                "Training & Leadership Support"
                            ].map((bullet, i) => (
                                <li key={i} className="flex items-center gap-8 group cursor-default">
                                    <span className="flex items-center justify-center w-16 h-16 rounded-[1.25rem] bg-gradient-to-br from-[#FAFAFA] to-[#F1F5F9] border border-gray-200/80 text-[#22A559] group-hover:border-[#22A559]/60 group-hover:bg-gradient-to-br group-hover:from-[#22A559] group-hover:to-[#177b3e] group-hover:text-white transition-all duration-500 shadow-[0_6px_20px_rgba(0,0,0,0.04),inset_0_2px_4px_rgba(255,255,255,1)] group-hover:shadow-[0_15px_30px_rgba(34,165,89,0.35),inset_0_2px_4px_rgba(255,255,255,0.4)] transform group-hover:scale-110">
                                        <svg className="w-7 h-7 drop-shadow-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                                    </span>
                                    <span className="font-bold text-[#0F2A44]/90 text-[22px] tracking-tight group-hover:text-[#22A559] transition-colors duration-400 drop-shadow-sm">{bullet}</span>
                                </li>
                            ))}
                        </ul>
                        
                        <Link href="/careers" className="inline-flex items-center gap-5 bg-gradient-to-b from-[#0F2A44] to-[#06121D] text-white font-bold text-[20px] px-14 py-7 rounded-[1.25rem] hover:from-[#13304a] hover:to-[#081827] transition-all duration-500 shadow-[0_20px_45px_-10px_rgba(15,42,68,0.5),inset_0_1px_2px_rgba(255,255,255,0.15)] hover:shadow-[0_30px_60px_-10px_rgba(15,42,68,0.7),inset_0_1px_2px_rgba(255,255,255,0.2)] hover:-translate-y-2 border border-[#0F2A44] group">
                            <span className="tracking-wide">View Opportunities</span>
                            <ArrowRight className="w-6 h-6 opacity-70 group-hover:opacity-100 group-hover:translate-x-2 transition-all duration-500"/>
                        </Link>
                    </div>
                    
                    {/* The Executive System / Product Panel */}
                    <div className="order-1 lg:order-2 relative aspect-[4/3] rounded-[3.5rem] overflow-hidden shadow-[0_50px_140px_-20px_rgba(15,42,68,0.55),0_0_0_1px_rgba(255,255,255,0.05)_inset] border border-transparent group perspective-1000">
                        {/* Elite Dark Product Surface */}
                        <div className="absolute inset-0 bg-gradient-to-br from-[#061424] via-[#0d2a45] to-[#02060b] z-0"></div>
                        
                        {/* Dramatic Inner Highlight & Edge Lighting */}
                        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-white/40 to-transparent z-10"></div>
                        <div className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-[#22A559]/30 to-transparent z-10"></div>
                        <div className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-white/20 via-transparent to-transparent z-10"></div>
                        
                        <div className="absolute inset-0 shadow-[inset_0_0_120px_rgba(34,165,89,0.1),inset_0_4px_40px_rgba(255,255,255,0.04)] z-0 mix-blend-screen pointer-events-none"></div>
                        
                        {/* Advanced Technical Flow Pattern */}
                        <svg className="absolute inset-0 w-full h-full opacity-[0.08] z-0 mix-blend-plus-lighter pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                            <defs>
                                <pattern id="abstractGraph" width="100" height="100" patternUnits="userSpaceOnUse">
                                    <path d="M 100 0 L 0 0 0 100" fill="none" stroke="currentColor" strokeWidth="1" />
                                    <circle cx="100" cy="100" r="2" fill="currentColor" />
                                    <path d="M 0 100 Q 50 50 100 0" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="4 4" />
                                    <path d="M 50 100 L 100 50" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 6" />
                                </pattern>
                            </defs>
                            <rect width="100%" height="100%" fill="url(#abstractGraph)" className="text-[#22A559]" />
                        </svg>
                        
                        {/* Directional Internal Light */}
                        <div className="absolute top-[20%] right-[20%] w-[350px] h-[350px] bg-[radial-gradient(circle_at_center,rgba(34,165,89,0.2)_0%,transparent_60%)] -translate-x-1/2 -translate-y-1/2 blur-[40px] z-0 mix-blend-screen transition-all duration-1000 group-hover:scale-125 group-hover:opacity-100 opacity-60"></div>
                        
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-16 text-center pointer-events-none">
                            <div className="transform transition-all duration-1000 group-hover:scale-[1.08] group-hover:-translate-y-6">
                                {/* Glass Centerpiece Icon Container */}
                                <div className="inline-flex items-center justify-center w-40 h-40 rounded-full bg-gradient-to-br from-white/10 to-transparent border border-white/20 mb-14 backdrop-blur-3xl shadow-[0_35px_70px_rgba(0,0,0,0.6),inset_0_2px_20px_rgba(255,255,255,0.15)] relative group-hover:from-white/15 group-hover:border-[#22A559]/60 transition-all duration-700">
                                     <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(34,165,89,0.5)_0%,transparent_80%)] opacity-0 group-hover:opacity-100 transition-opacity duration-1000 blur-2xl"></div>
                                     <svg className="w-16 h-16 text-[#22A559] relative z-10 drop-shadow-[0_0_25px_rgba(34,165,89,0.9)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                </div>
                                <h3 className="text-[48px] font-black mb-8 tracking-tight text-white drop-shadow-2xl text-transparent bg-clip-text bg-gradient-to-b from-[#FFFFFF] to-[#A0AEC0]">Inbound Client Call</h3>
                                <div className="inline-block px-6 py-3 rounded-full bg-[#22A559]/20 border border-[#22A559]/50 backdrop-blur-2xl shadow-[0_8px_25px_rgba(34,165,89,0.25),inset_0_1px_2px_rgba(255,255,255,0.2)]">
                                    <p className="text-[#22A559] text-[17px] font-bold tracking-[0.2em] uppercase drop-shadow-[0_0_12px_rgba(34,165,89,0.8)] flex items-center gap-3">
                                        <span className="w-2.5 h-2.5 rounded-full bg-[#22A559] animate-pulse"></span>
                                        Routed in Real Time
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Trust() {
    return (
        <section className="py-24 sm:py-40 lg:py-56 bg-gradient-to-b from-[#FAFAFA] to-white border-t border-gray-200/60 relative">
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 text-center relative z-10">
                <div className="inline-block text-[#22A559] font-black text-[15px] tracking-[0.3em] uppercase mb-10 opacity-100 drop-shadow-sm border-b-2 border-[#22A559]/30 pb-2">Corporate Validation</div>
                <h2 className="text-[52px] sm:text-[72px] font-black mb-32 text-[#0F2A44] tracking-tight drop-shadow-sm">Production at Scale.</h2>
                <div className="grid lg:grid-cols-2 gap-16 text-left max-w-[1200px] mx-auto">
                    {[
                        {
                            quote: "The inbound routing system entirely shifted my focus. I am speaking with high-intent life insurance clients continuously, abandoning manual prospecting entirely.",
                            author: "Senior Producing Agent"
                        },
                        {
                            quote: "The provided sales process and CRM alignment deliver consistent results. The inbound system handles the initial lead generation with absolute precision.",
                            author: "Managing Director, Meta Coast Financial"
                        }
                    ].map((testimonial, i) => (
                        <div key={i} className="bg-gradient-to-br from-[#ffffff] via-[#ffffff] to-[#f4f9f6] p-20 sm:p-24 rounded-[3.5rem] border border-gray-200/80 shadow-[0_30px_70px_-15px_rgba(15,42,68,0.1),0_0_0_1px_rgba(255,255,255,1)_inset] hover:shadow-[0_45px_120px_-15px_rgba(15,42,68,0.2),0_0_0_1px_rgba(255,255,255,1)_inset] transition-all duration-700 hover:-translate-y-5 group relative overflow-hidden">
                            
                            {/* Inner gradient surface highlight */}
                            <div className="absolute top-0 inset-x-0 h-[4px] bg-gradient-to-r from-transparent via-[#22A559]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                            
                            <div className="relative z-10">
                                <div className="flex text-[#22A559] mb-14 space-x-3">
                                    {[...Array(5)].map((_, j) => (
                                        <svg key={j} className="w-9 h-9 drop-shadow-[0_4px_12px_rgba(34,165,89,0.35)] opacity-90 group-hover:opacity-100 transition-all duration-500 group-hover:scale-110" style={{ transitionDelay: `${j * 50}ms` }} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                                    ))}
                                </div>
                                <p className="text-[#0F2A44] leading-[1.75] mb-20 text-[26px] font-bold tracking-tight relative drop-shadow-sm">
                                    <span className="absolute -top-10 -left-10 text-[100px] text-gray-200/60 select-none font-serif leading-none">&quot;</span>
                                    {testimonial.quote}
                                </p>
                                <div className="flex items-center gap-8">
                                    <div className="w-24 h-24 rounded-[1.5rem] bg-gradient-to-br from-[#f0f9f4] to-white border border-[#22A559]/40 flex items-center justify-center shadow-[inset_0_2px_15px_rgba(34,165,89,0.1),0_10px_25px_rgba(0,0,0,0.04)] group-hover:border-[#22A559] transition-all duration-500 group-hover:shadow-[inset_0_2px_20px_rgba(34,165,89,0.25),0_15px_35px_rgba(34,165,89,0.25)]">
                                        <span className="text-[#22A559] font-black text-4xl drop-shadow-md">{testimonial.author.charAt(0)}</span>
                                    </div>
                                    <div>
                                        <div className="font-black text-[#0F2A44] tracking-tight text-[24px] drop-shadow-sm">{testimonial.author}</div>
                                        <div className="text-[16px] text-[#0F2A44]/60 font-black uppercase tracking-[0.25em] mt-3">Meta Coast Financial</div>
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

function FinalCTA() {
    return (
        <section className="py-44 sm:py-64 bg-gradient-to-b from-[#06111D] to-[#010307] text-white overflow-hidden relative border-t-[3px] border-[#12304d]">
            {/* Cinematic Noise & Texture */}
            <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.05] mix-blend-overlay pointer-events-none"></div>
            
            {/* Extremely dramatic institutional lighting */}
            <div className="absolute top-0 left-0 w-full h-[1200px] bg-[radial-gradient(ellipse_at_top,rgba(15,42,68,1)_0%,transparent_70%)] opacity-90 mix-blend-screen pointer-events-none"></div>
            <div className="absolute bottom-0 inset-x-0 h-[800px] bg-[radial-gradient(ellipse_at_bottom,rgba(34,165,89,0.18)_0%,transparent_60%)] mix-blend-screen pointer-events-none"></div>
            
            {/* Directional Edge Highlights */}
            <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-transparent via-[#22A559]/35 to-transparent shadow-[0_0_30px_rgba(34,165,89,0.3)]"></div>
            
            <div className="max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14 relative z-10">
                <div className="text-center mb-36">
                    <div className="inline-block text-[#22A559] font-black text-[16px] tracking-[0.3em] uppercase mb-10 opacity-100 drop-shadow-sm border-b-2 border-[#22A559]/40 pb-3">Get Started</div>
                    <h2 className="text-[58px] sm:text-[84px] font-black tracking-tight drop-shadow-[0_10px_40px_rgba(0,0,0,0.5)]">Start Here.</h2>
                </div>
                
                <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 max-w-[1300px] mx-auto">
                    {/* Client CTA Card - Premium Institutional Design */}
                    <div className="bg-gradient-to-br from-[#0F2A44]/60 to-[#05111b]/80 backdrop-blur-3xl border border-white/10 p-20 sm:p-28 rounded-[4rem] text-center flex flex-col items-center shadow-[0_45px_130px_rgba(0,0,0,0.9),inset_0_3px_25px_rgba(255,255,255,0.06)] hover:border-white/20 transition-all duration-700 hover:-translate-y-6 hover:shadow-[0_60px_180px_rgba(0,0,0,1),inset_0_4px_40px_rgba(255,255,255,0.12)] group relative overflow-hidden">
                        {/* Elite Highlight Top */}
                        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-white/40 to-transparent"></div>
                        
                        <div className="w-40 h-40 rounded-[3rem] bg-gradient-to-br from-[#22A559]/15 to-transparent flex items-center justify-center mb-16 border border-[#22A559]/40 group-hover:bg-[#22A559] group-hover:border-[#22A559] transition-all duration-700 shadow-[inset_0_0_50px_rgba(34,165,89,0.1)] group-hover:shadow-[0_0_80px_rgba(34,165,89,0.7),inset_0_3px_20px_rgba(255,255,255,0.4)] transform group-hover:scale-110 group-hover:-rotate-3">
                             <ShieldCheck className="w-20 h-20 text-[#22A559] group-hover:text-white transition-colors duration-500 drop-shadow-lg" />
                        </div>
                        <h3 className="text-[52px] font-black mb-10 tracking-tight text-white drop-shadow-[0_5px_25px_rgba(0,0,0,0.6)]">Client Portal</h3>
                        <p className="text-[#FAFAFA]/70 mb-24 max-w-lg text-[24px] leading-[1.8] font-light tracking-wide">Request a comprehensive policy review to optimize your current coverage and ensure your family is fully protected.</p>
                        <Link href="/get-started" className="mt-auto bg-gradient-to-b from-[#22A559] to-[#156e39] text-white font-black text-[23px] w-full py-8 rounded-[1.75rem] hover:from-[#26b864] hover:to-[#1a8546] transition-all duration-700 shadow-[0_20px_50px_-10px_rgba(34,165,89,0.7),inset_0_2px_4px_rgba(255,255,255,0.3)] hover:shadow-[0_40px_90px_-10px_rgba(34,165,89,1),inset_0_3px_6px_rgba(255,255,255,0.5)] border border-[#22A559]/50 flex justify-center items-center gap-6 group/btn">
                            <span className="tracking-wide drop-shadow-md">Start Policy Review</span>
                            <ArrowRight className="w-8 h-8 group-hover/btn:translate-x-3 transition-transform duration-500 drop-shadow-md" />
                        </Link>
                    </div>
                    
                    {/* Agent CTA Card - Premium Institutional Design */}
                    <div className="bg-gradient-to-br from-[#0F2A44]/60 to-[#05111b]/80 backdrop-blur-3xl border border-white/10 p-20 sm:p-28 rounded-[4rem] text-center flex flex-col items-center shadow-[0_45px_130px_rgba(0,0,0,0.9),inset_0_3px_25px_rgba(255,255,255,0.06)] hover:border-white/20 transition-all duration-700 hover:-translate-y-6 hover:shadow-[0_60px_180px_rgba(0,0,0,1),inset_0_4px_40px_rgba(255,255,255,0.12)] group relative overflow-hidden">
                        {/* Elite Highlight Top */}
                        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-white/40 to-transparent"></div>
                        
                        <div className="w-40 h-40 rounded-[3rem] bg-gradient-to-br from-white/10 to-transparent flex items-center justify-center mb-16 border border-white/20 group-hover:bg-white group-hover:border-white transition-all duration-700 shadow-[inset_0_0_50px_rgba(255,255,255,0.05)] group-hover:shadow-[0_0_80px_rgba(255,255,255,0.5),inset_0_3px_20px_rgba(255,255,255,1)] transform group-hover:scale-110 group-hover:rotate-3">
                             <Users className="w-20 h-20 text-white group-hover:text-[#0F2A44] transition-colors duration-500 drop-shadow-lg" />
                        </div>
                        <h3 className="text-[52px] font-black mb-10 tracking-tight text-white drop-shadow-[0_5px_25px_rgba(0,0,0,0.6)]">Agent Access</h3>
                        <p className="text-[#FAFAFA]/70 mb-24 max-w-lg text-[24px] leading-[1.8] font-light tracking-wide">Partner with a brokerage built for producers. Get direct access to inbound clients, precise routing, and real sales support.</p>
                        <Link href="/careers" className="mt-auto bg-gradient-to-b from-[#ffffff] to-[#e2e8f0] text-[#0F2A44] font-black text-[23px] w-full py-8 rounded-[1.75rem] hover:from-white hover:to-white transition-all duration-700 shadow-[0_20px_50px_-10px_rgba(255,255,255,0.35),inset_0_3px_6px_rgba(255,255,255,1)] hover:shadow-[0_40px_90px_-10px_rgba(255,255,255,0.6),inset_0_4px_8px_rgba(255,255,255,1)] border border-white/70 flex justify-center items-center gap-6 group/btn">
                            <span className="tracking-wide drop-shadow-sm">View Opportunities</span>
                            <ArrowRight className="w-8 h-8 group-hover/btn:translate-x-3 transition-transform duration-500 drop-shadow-sm" />
                        </Link>
                    </div>
                </div>
            </div>
        </section>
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

export default function HomePage() {
    return (
        <main className="bg-gradient-to-b from-[#FAFAFA] to-white text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white overflow-hidden">
            <Header />
            <EliteHero logoSrc="/mcf_logo_final_transparent.png" />
            <Authority />
            <Opportunity />
            <Trust />
            <FinalCTA />
            <Footer />
        </main>
    );
}
