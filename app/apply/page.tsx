import { Header, Footer, ApplicationSection } from "../page";
import { ApplyTracker } from "./ApplyTracker";

export const metadata = {
  title: 'Apply - Meta Coast Financial',
  description: 'Submit your profile to speak with our team about joining Meta Coast Financial.',
  alternates: {
    canonical: 'https://metacoastfinancial.com/apply',
  },
};

function ApplyHero() {
  return (
    <section className="bg-[#03162B] text-white py-16">
      <div className="max-w-4xl mx-auto px-6 text-center">
        <h1 className="text-[36px] md:text-[48px] font-black mb-4 leading-tight">
          Stop Prospecting. Start Producing.
        </h1>

        <p className="text-white/80 text-[18px] mb-6">
          We put you in front of real inbound life insurance calls.
        </p>

        <div className="flex flex-col sm:flex-row justify-center gap-4 text-[14px]">
          <span>✔ No cold calling</span>
          <span>✔ Structured system</span>
          <span>✔ Built for agents who want to work</span>
        </div>
      </div>
    </section>
  );
}

export default function ApplyPage() {
    return (
        <main className="bg-white text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white">
            <Header variant="minimal" />
            <ApplyTracker />
            <ApplyHero />
            <ApplicationSection />
            <Footer />
        </main>
    );
}
