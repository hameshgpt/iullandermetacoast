import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/require-user';

export default async function CarrierImportsLayout({ children }: { children: React.ReactNode }) {
    const user = await requireUser();
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        redirect('/dashboard');
    }
    return <>{children}</>;
}
