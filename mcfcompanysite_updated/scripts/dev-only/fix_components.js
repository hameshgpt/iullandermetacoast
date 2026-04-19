const fs = require('fs');
const path = require('path');

const filesToUpdate = [
    'app/page.tsx',
    'app/about/page.tsx',
    'app/services/page.tsx',
    'app/careers/page.tsx'
];

const newHeader = `function Header() {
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
                        <Link href="/get-started" className="relative overflow-hidden bg-[#22A559] text-white px-10 py-[18px] rounded-[10px] transition-all duration-500 shadow-[0_8px_20px_-5px_rgba(34,165,89,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.7),inset_0_1px_1px_rgba(255,255,255,0.3)] hover:-translate-y-[2px] hover:bg-[#1a8546] font-bold flex items-center gap-2 group">
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out skew-x-12"></div>
                            <span className="relative z-10 drop-shadow-sm tracking-wide">Get Started</span>
                        </Link>
                    </nav>
                    <Link href="/get-started" className="xl:hidden flex relative overflow-hidden bg-[#22A559] text-white px-5 py-2.5 rounded-lg transition-all duration-300 shadow-[0_10px_20px_-5px_rgba(34,165,89,0.4)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.6)] hover:bg-[#1a8546] font-bold items-center justify-center group active:scale-95">
                        <span className="relative z-10 text-[14px]">Get Started</span>
                    </Link>
                </div>
            </div>
        </header>
    );`;

const newFooter = `function Footer() {
    return (
        <footer className="bg-[#02070D] text-white/50 pt-28 md:pt-44 lg:pt-56 pb-16 md:pb-24 border-t border-white/10 relative overflow-hidden">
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
                    <div className="flex flex-wrap gap-16 md:gap-32 xl:gap-48 pt-4 md:pt-12">
                        <div>
                            <h4 className="text-white font-black mb-8 md:mb-14 tracking-[0.2em] md:tracking-[0.3em] uppercase text-[14px] md:text-[16px] opacity-100 border-b-2 border-white/10 pb-4 md:pb-6">Company</h4>
                            <div className="flex flex-col gap-6 md:gap-10 text-[18px] md:text-[21px] font-bold">
                                <Link href="/" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-4 md:gap-5 group">
                                    <span className="w-2 md:w-2.5 h-2 md:h-2.5 rounded-full bg-[#22A559] shadow-[0_0_15px_rgba(34,165,89,0.8)] group-hover:shadow-[0_0_25px_rgba(34,165,89,1)] transition-all duration-400"></span> Home
                                </Link>
                                <Link href="/about" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-4 md:gap-5 group">
                                    <span className="w-2 md:w-2.5 h-2 md:h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> About
                                </Link>
                                <Link href="/services" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-4 md:gap-5 group">
                                    <span className="w-2 md:w-2.5 h-2 md:h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Services
                                </Link>
                                <Link href="/careers" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-4 md:gap-5 group">
                                    <span className="w-2 md:w-2.5 h-2 md:h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Careers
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
}`;

for (const file of filesToUpdate) {
    const filePath = path.join('/Users/alexsiegel/IULLANDER1', file);
    if (!fs.existsSync(filePath)) continue;
    
    let content = fs.readFileSync(filePath, 'utf-8');

    // Replace function Header() { ... }
    const headStart = content.indexOf('function Header() {');
    if (headStart !== -1) {
        let headEnd = content.indexOf('function', headStart + 1);
        if (headEnd === -1) { headEnd = content.indexOf('export default', headStart + 1); }
        // To be safe, look for closing tag of header manually
        const headMatch = content.match(/function Header\(\) \{[\s\S]*?<\/header>[\s\n]*\}/);
        if (headMatch) {
            content = content.replace(headMatch[0], newHeader);
        }
    }

    // Replace function Footer() { ... }
    const footStart = content.indexOf('function Footer() {');
    if (footStart !== -1) {
        const footMatch = content.match(/function Footer\(\) \{[\s\S]*?<\/footer>[\s\n]*\}/);
        if (footMatch) {
            content = content.replace(footMatch[0], newFooter);
        }
    }

    // Fix spacing in Authority section
    content = content.replace(/className="py-32 md:py-48 bg-gradient/g, 'className="py-20 md:py-32 lg:py-48 bg-gradient');
    // Fix padding in Authority section
    content = content.replace(/max-w-\[1400px\] mx-auto px-10 lg:px-14/g, 'max-w-[1400px] mx-auto px-6 md:px-10 lg:px-14');

    // Fix spacing in Opportunity section
    content = content.replace(/py-40 sm:py-56 bg-gradient/g, 'py-24 sm:py-40 lg:py-56 bg-gradient');
    
    // Fix overflow of cards on smaller screens (adding text wrap) - handled by Grid, break words
    // Not strictly necessary as grid-cols-1 handles it, but maybe gap is large
    content = content.replace(/gap-24 xl:gap-32 items-center/g, 'gap-16 lg:gap-24 xl:gap-32 items-center');

    // About/Services page specific spacing fixes
    content = content.replace(/py-32 bg-white/g, 'py-20 md:py-32 bg-white');
    content = content.replace(/py-40 bg-gradient/g, 'py-20 md:py-40 bg-gradient');
    content = content.replace(/p-32 flex flex-col/g, 'p-12 md:p-20 lg:p-32 flex flex-col');

    fs.writeFileSync(filePath, content);
}
console.log("Replaced fully");
