import { Metadata } from 'next';
import ClientPage from './ClientPage';

export const metadata: Metadata = {
    title: "Policy Review | Meta Coast Financial",
    description: "Review your life insurance policy and see if you qualify for better rates or improved coverage.",
    openGraph: {
        title: "Policy Review | Meta Coast Financial",
        description: "Review your life insurance policy and see if you qualify for better rates or improved coverage.",
        siteName: 'Meta Coast Financial',
        locale: 'en_US',
        type: 'website',
    },
    robots: { index: false, follow: false },
};

export default function GetStartedPage() {
    return <ClientPage />;
}
