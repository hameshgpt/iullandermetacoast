import * as React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    let user;
    try {
        user = await requireUser();
    } catch {
        // No valid session — show access restricted
        return (
            <div className="w-full flex items-center justify-center p-12 h-[80vh] fade-in">
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-12 text-center max-w-lg mx-auto">
                    <div className="bg-rose-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
                        <ShieldAlert className="w-8 h-8 text-rose-400" />
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-slate-100 mb-2">Access Restricted</h2>
                    <p className="text-slate-500 font-medium mb-8 leading-relaxed">
                        Please log in to access this area.
                    </p>
                    <Link href="/auth" className="px-6 py-3 bg-brand-navy text-white font-bold rounded-lg shadow-sm hover:bg-slate-800 transition-colors inline-block">
                        Sign In
                    </Link>
                </div>
            </div>
        );
    }
    
    // Allow: ADMIN, OPS (global), or agency owners/admins/managers (scoped access)
    const ADMIN_ALLOWED_ROLES = ['ADMIN', 'OPS'];
    const AGENCY_LEADER_ROLES = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'];
    const isGlobalAdmin = ADMIN_ALLOWED_ROLES.includes(user.role);
    const isAgencyLeader = AGENCY_LEADER_ROLES.includes(user.membership_role || '');
    
    if (!isGlobalAdmin && !isAgencyLeader) {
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

