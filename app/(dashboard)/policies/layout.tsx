import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/require-user';

export default async function PoliciesLayout({ children }: { children: React.ReactNode }) {
    const user = await requireUser();
    if (!['ADMIN', 'OPS', 'MANAGER'].includes(user.role)) {
        redirect('/dashboard');
    }
    return <>{children}</>;
}
