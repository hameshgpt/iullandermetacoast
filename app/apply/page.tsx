import { Header, Footer, ApplicationSection } from "../page";

export const metadata = {
  title: 'Apply - Meta Coast Financial',
  description: 'Submit your profile to join the Meta Coast Financial institutional production platform.',
};

export default function ApplyPage() {
    return (
        <main className="bg-white text-[#0F2A44] font-sans antialiased selection:bg-[#22A559] selection:text-white">
            <Header />
            <ApplicationSection />
            <Footer />
        </main>
    );
}
