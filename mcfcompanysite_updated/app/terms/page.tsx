import type { Metadata } from 'next';
import Link from 'next/link';
import { AgentLoginButton } from '@/components/ui/agent-login-button';
import Image from 'next/image';

export const metadata: Metadata = {
    title: 'Meta Coast Financial | Terms of Engagement',
    description: 'Terms of Engagement and Service for Meta Coast Financial life insurance brokerage.',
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
        <footer className="bg-[#02070D] text-white/50 pt-32 md:pt-44 lg:pt-56 pb-16 md:pb-24 border-t border-white/10 relative overflow-hidden mt-20">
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
                </div>
            </div>
        </footer>
    );
}

export default function TermsPage() {
    return (
        <main className="bg-[#FAFAFA] text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white min-h-screen flex flex-col">
            <Header />
            <section className="pt-24 md:pt-40 pb-20 relative bg-[#03162B] text-white">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(34,165,89,0.08),transparent_60%),linear-gradient(180deg,#03162B_0%,#010912_100%)]" />
                <div className="max-w-[1000px] mx-auto px-6 md:px-10 lg:px-14 text-center relative z-10">
                    <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-6">Terms of Engagement</h1>
                    <p className="text-white/60 text-lg md:text-xl font-light">Last Updated: March 2026</p>
                </div>
            </section>
            
            <section className="max-w-[1000px] mx-auto px-8 md:px-14 lg:px-20 py-16 md:py-24 bg-white rounded-3xl -mt-10 shadow-[0_20px_40px_-15px_rgba(15,42,68,0.06)] relative z-10 border border-gray-100 flex-grow mb-16">
                <div className="text-[#0F2A44]/80 text-[17px] leading-[1.8] space-y-8">
                    <p>
                        Welcome to Meta Coast Financial. By accessing our website or utilizing our services, you agree to comply with and be bound by the following Terms of Engagement. Please review them carefully.
                    </p>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">1. Services Provided</h2>
                        <p>
                            Meta Coast Financial operates as a licensed life insurance brokerage. Our services include but are not limited to policy review, needs analysis, and precise coverage placement across Indexed Universal Life (IUL), Term Life, and Final Expense products. We connect clients with appropriate insurance carriers to secure coverage.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">2. Client Responsibilities</h2>
                        <p>
                            When requesting quotes or applying for insurance through Meta Coast Financial, you agree to provide accurate, current, and complete information. Any misrepresentation or omission of material facts may result in the denial of coverage or cancellation of an active policy by the respective insurance carrier.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">3. No Guaranteed Placement</h2>
                        <p>
                            While our objective is to secure the most advantageous coverage for our clients, the issuance of life insurance policies is ultimately at the discretion of the underwriting insurance carrier. Meta Coast Financial cannot guarantee approval, specific premium rates, or final placement.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">4. Intellectual Property</h2>
                        <p>
                            The content, organization, graphics, design, compilation, magnetic translation, digital conversion and other matters related to the Site are protected under applicable copyrights, trademarks and other proprietary rights. The copying, redistribution, use or publication by you of any such matters or any part of the Site is strictly prohibited.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">5. Limitation of Liability</h2>
                        <p>
                            Meta Coast Financial, its affiliates, agents, and employees shall not be liable for any direct, indirect, incidental, special or consequential damages resulting from the use or inability to use our services, or for the cost of procurement of substitute services.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">6. Changes to Terms</h2>
                        <p>
                            Meta Coast Financial reserves the right to modify these Terms of Engagement at any time. We will provide notice of significant changes by updating the date at the top of this page. Your continued use of our services following any such changes constitutes your acceptance of the new terms.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-[#0F2A44] mb-4">7. Contact Information</h2>
                        <p>
                            If you have questions or concerns regarding these Terms of Engagement, please contact our team through the standard communication channels provided on this website.
                        </p>
                    </div>
                </div>
            </section>
            <Footer />
        </main>
    );
}
