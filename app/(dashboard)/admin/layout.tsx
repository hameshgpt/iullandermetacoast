import * as React from 'react';
import { headers } from 'next/headers';
import { requireUser } from '@/lib/auth/require-user';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

/**
 * Admin layout — gateway for all /admin/* routes.
 * 
 * Access rules:
 *   ADMIN / OPS → full access to all /admin/* routes
 *   ORG_OWNER / ORG_ADMIN / ORG_MANAGER → only /admin/marketing/* (scoped)
 *   Everyone else → blocked with "Access Restricted"
 */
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
    
    const ADMIN_ALLOWED_ROLES = ['ADMIN', 'OPS'];
    const AGENCY_LEADER_ROLES = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'];
    const isGlobalAdmin = ADMIN_ALLOWED_ROLES.includes(user.role);
    const isAgencyLeader = AGENCY_LEADER_ROLES.includes(user.membership_role || '');
    
    // Global admins get full access
    if (isGlobalAdmin) {
        return <>{children}</>;
    }
    
    // Agency leaders: only allowed through /admin/marketing/* routes
    // The child marketing layout further restricts per-tab access
    if (isAgencyLeader) {
        const headersList = await headers();
        const currentPath = headersList.get('x-pathname') || '';
        
        // Allow only /admin/marketing/* for agency leaders
        const isMarketingRoute = currentPath.startsWith('/admin/marketing');
        
        if (isMarketingRoute) {
            return <>{children}</>;
        }
        
        // Block all other /admin/* routes for agency leaders
        return (
            <div className="w-full flex items-center justify-center p-12 h-[80vh] fade-in">
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-12 text-center max-w-lg mx-auto">
                    <div className="bg-rose-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
                        <ShieldAlert className="w-8 h-8 text-rose-400" />
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-slate-100 mb-2">Access Restricted</h2>
                    <p className="text-slate-500 font-medium mb-8 leading-relaxed">
                        This section is reserved for platform administration. Your agency management tools are available from your dashboard.
                    </p>
                    <Link href="/dashboard" className="px-6 py-3 bg-brand-navy text-white font-bold rounded-lg shadow-sm hover:bg-slate-800 transition-colors inline-block">
                        Return to Dashboard
                    </Link>
                </div>
            </div>
        );
    }
    
    // Everyone else (agents, non-agency managers) — blocked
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

