const fs = require('fs');
const path = require('path');

const files = [
    'app/page.tsx',
    'app/about/page.tsx',
    'app/services/page.tsx',
    'app/careers/page.tsx',
    'app/terms/page.tsx',
    'app/privacy/page.tsx'
];

const IMPORT_STATEMENT = `\nimport { AgentLoginButton } from '@/components/ui/agent-login-button';`;

const DESKTOP_TARGET = `<Link href="/get-started" className="relative overflow-hidden bg-[#22A559] text-white px-10 py-[18px]`;
const DESKTOP_INJECT = `<AgentLoginButton variant="header" />\n                        <Link href="/get-started" className="relative overflow-hidden bg-[#22A559] text-white px-10 py-[18px]`;

const MOBILE_TARGET_REGEX = /<Link href="\/get-started" className="xl:hidden flex relative overflow-hidden bg-\[#22A559\] text-white px-5 py-2\.5 rounded-lg transition-all duration-300 shadow-\[0_10px_20px_-5px_rgba\(34,165,89,0\.4\)\] hover:shadow-\[0_12px_25px_-5px_rgba\(34,165,89,0\.6\)\] hover:bg-\[#1a8546\] font-bold items-center justify-center group active:scale-95">/g;

const MOBILE_INJECT = `<div className="xl:hidden flex items-center gap-3">
                        <AgentLoginButton variant="mobile" />
                        <Link href="/get-started" className="flex relative overflow-hidden bg-[#22A559] text-white px-5 py-2.5 rounded-lg transition-all duration-300 shadow-[0_10px_20px_-5px_rgba(34,165,89,0.4)] hover:shadow-[0_12px_25px_-5px_rgba(34,165,89,0.6)] hover:bg-[#1a8546] font-bold items-center justify-center group active:scale-95">`;

const MOBILE_CLOSE_TARGET = `<span className="relative z-10 text-[14px]">Get Started</span>\n                    </Link>`;
const MOBILE_CLOSE_INJECT = `<span className="relative z-10 text-[14px]">Get Started</span>\n                        </Link>\n                    </div>`;


const FOOTER_TARGET = `<Link href="/careers" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">\n                                    <span className="w-2.5 h-2.5 rounded-full bg-[#22A559] shadow-[0_0_15px_rgba(34,165,89,0.8)] group-hover:shadow-[0_0_25px_rgba(34,165,89,1)] transition-all duration-400"></span> Careers\n                                </Link>`;
const FOOTER_INJECT = `<Link href="/careers" className="text-[#FAFAFA]/50 hover:text-white transition-colors duration-400 flex items-center gap-5 group">\n                                    <span className="w-2.5 h-2.5 rounded-full bg-white/20 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-400"></span> Careers\n                                </Link>\n                                <AgentLoginButton variant="footer" />`;


files.forEach(file => {
    const fullPath = path.join(__dirname, file);
    if (!fs.existsSync(fullPath)) {
        console.warn(`File not found: ${file}`);
        return;
    }

    let code = fs.readFileSync(fullPath, 'utf8');

    // 1. Add Import
    if (!code.includes('AgentLoginButton')) {
        // insert after first import
        code = code.replace(/import Link from 'next\/link';/, `import Link from 'next/link';${IMPORT_STATEMENT}`);
        
        if (!code.includes('AgentLoginButton')) {
             code = code.replace(/import {/, `${IMPORT_STATEMENT}\nimport {`);
        }
    }

    // 2. Desktop Nav
    if (!code.includes('<AgentLoginButton variant="header" />')) {
        code = code.replace(DESKTOP_TARGET, DESKTOP_INJECT);
    }

    // 3. Mobile Nav
    if (!code.includes('<AgentLoginButton variant="mobile" />')) {
        code = code.replace(MOBILE_TARGET_REGEX, MOBILE_INJECT);
        code = code.replace(MOBILE_CLOSE_TARGET, MOBILE_CLOSE_INJECT);
    }

    // 4. Footer
    if (!code.includes('<AgentLoginButton variant="footer" />')) {
        code = code.replace(FOOTER_TARGET, FOOTER_INJECT);
    }

    fs.writeFileSync(fullPath, code);
    console.log(`✅ Injected Agent Login elements into ${file}`);
});
