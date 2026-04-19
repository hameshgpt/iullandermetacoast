import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function RecruitingSectionLayout({ children }: { children: React.ReactNode }) {
    const user = await requireUser();
    
    if (user.role !== 'ADMIN' && user.role !== 'RECRUITER') {
        redirect('/dashboard');
    }
    
    return <>{children}</>;
}
