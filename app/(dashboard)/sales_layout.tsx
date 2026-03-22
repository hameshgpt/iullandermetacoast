import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function SalesIsolationLayout({ children }: { children: React.ReactNode }) {
    const user = await requireUser();
    if (user.role === 'RECRUITER') {
        redirect('/dashboard');
    }
    return <>{children}</>;
}
