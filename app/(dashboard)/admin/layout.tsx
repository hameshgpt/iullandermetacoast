import * as React from 'react';
import { getSessionCookie } from '@/lib/auth/session';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const session = await getSessionCookie();
    
    // Natively enforce that only ADMIN/OPS roles can evaluate or render an admin partial shell tree anywhere internally
    const ADMIN_ALLOWED_ROLES = ['ADMIN', 'OPS'];
    if (!session?.role || !ADMIN_ALLOWED_ROLES.includes(session.role)) {
        return (
            <div className="w-full flex items-center justify-center p-12 h-[80vh] fade-in">
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-12 text-center max-w-lg mx-auto">
                    <div className="bg-rose-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
                        <ShieldAlert className="w-8 h-8 text-rose-400" />
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-slate-100 mb-2">Access Restricted</h2>
                    <p className="text-slate-500 font-medium mb-8 leading-relaxed">
                        This workspace is explicitly reserved for Administrative, Operational, and Managerial routing. Your agent provisioning profile does not carry execution bounds for these internal surfaces.
                    </p>
                    <Link href="/dashboard" className="px-6 py-3 bg-brand-navy text-white font-bold rounded-lg shadow-sm hover:bg-slate-800 transition-colors inline-block">
                        Return to Personal Dashboard
                    </Link>
                </div>
            </div>
        );
    }
    
    return <>{children}</>;
}
