import { Header, Footer } from "../page";
import { ApplyTracker } from "./ApplyTracker";
import AgentApplicationForm from "@/components/AgentApplicationForm";
import { CheckCircle2 } from "lucide-react";

export const metadata = {
  title: 'Apply - Meta Coast Financial',
  description: 'Submit your profile to speak with our team about joining Meta Coast Financial.',
  alternates: {
    canonical: 'https://metacoastfinancial.com/apply',
  },
};

export default function ApplyPage() {
    return (
        <main className="bg-[#FAFAFA] text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white min-h-screen flex flex-col">
            <Header variant="minimal" />
            <ApplyTracker />
            
            <section className="flex-grow pb-16 pt-8 md:pt-12">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 md:px-8">
                    
                    {/* Top Concrete Copy & Immediate Qualification */}
                    <div className="text-center mb-8">
                        <h1 className="text-[32px] sm:text-[44px] md:text-[48px] font-black text-[#0F2A44] leading-[1.1] mb-4 tracking-tight drop-shadow-sm">
                            Apply to Join the Team
                        </h1>
                        <p className="text-[18px] md:text-[20px] text-[#0F2A44]/70 font-medium tracking-wide mb-6">
                            West Palm Beach in-office opportunity with live inbound call flow for candidates seeking a serious opportunity in life insurance sales.
                        </p>
                        
                        {/* Qualification Qualifier */}
                        <div className="inline-block bg-[#0F2A44]/[0.03] border border-[#0F2A44]/10 rounded-xl px-5 py-3 mb-6">
                            <span className="text-[14px] md:text-[15px] font-bold text-[#0F2A44]/80">
                                Licensed agents are our primary focus, but we review every serious application.
                            </span>
                        </div>
                        
                        {/* 3 Metric-Focused Scan Bullets */}
                        <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-center gap-3 sm:gap-6 bg-white border border-gray-200 shadow-sm px-5 py-4 rounded-xl mx-auto max-w-full text-left sm:text-center">
                            <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559] flex-shrink-0"/><span className="font-bold text-[#0F2A44] text-[14px]">Takes 2 minutes</span></div>
                            <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559] flex-shrink-0"/><span className="font-bold text-[#0F2A44] text-[14px]">In-office in West Palm Beach</span></div>
                            <div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-[#22A559] flex-shrink-0"/><span className="font-bold text-[#0F2A44] text-[14px]">Inbound calls, no cold prospecting</span></div>
                        </div>
                    </div>

                    {/* Immediate Premium Form container */}
                    <div className="bg-white p-5 sm:p-10 md:p-12 rounded-[1.5rem] shadow-[0_20px_50px_-15px_rgba(15,42,68,0.06)] border border-gray-200 relative">
                        <AgentApplicationForm />
                    </div>
                </div>
            </section>

            {/* Secondary Trust / Validation Block */}
            <section className="bg-[#03162B] text-white py-16 mt-auto">
                <div className="max-w-3xl mx-auto px-6 text-center">
                    <h2 className="text-[28px] md:text-[36px] font-black mb-6 leading-tight drop-shadow-sm">
                        Stop Prospecting. Start Producing.
                    </h2>
                    <p className="text-white/70 text-[18px] md:text-[20px] mb-8 font-light max-w-2xl mx-auto leading-relaxed">
                        We built a system that puts you in front of real inbound life insurance calls, so you can do what you do best: sell.
                    </p>
                    <div className="flex flex-col gap-4 text-[16px] font-medium text-white/90 items-center justify-center">
                         <span className="flex items-center gap-3">✔ Consistent inbound call flow</span>
                         <span className="flex items-center gap-3">✔ Integrated CRM & Dialer</span>
                         <span className="flex items-center gap-3">✔ Built strictly for people who want to work</span>
                    </div>
                </div>
            </section>

            <Footer />
        </main>
    );
}
