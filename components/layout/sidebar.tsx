'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser, hasCapability } from '@/hooks/use-user';
import {
    LayoutDashboard, Users, FileText, FileSignature,
    Briefcase, CalendarClock, Shield, Database,
    CreditCard, Plus, GitMerge, Target, PieChart, Activity, Building, Wallet,
    UserPlus
} from 'lucide-react';

export function Sidebar() {
    const { data: user } = useUser();
    const pathname = usePathname();

    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const isManager = hasCapability(user, ['MANAGER', 'ADMIN', 'OPS']);
    const isRecruiter = user?.role === 'RECRUITER';
    const isNotRecruiter = user?.role !== 'RECRUITER';

    // Global admins/ops are NEVER treated as agency owners, even if they have an ORG_OWNER membership
    const isGlobalAdmin = user?.role === 'ADMIN' || user?.role === 'OPS';

    // Membership-role-aware detection — only for non-global users
    const isAgencyOwner = !isGlobalAdmin && (user?.membership_role === 'ORG_OWNER' || user?.membership_role === 'ORG_ADMIN');
    const isAgencyManager = !isGlobalAdmin && user?.membership_role === 'ORG_MANAGER';
    const isAgencyLevel = isAgencyOwner || isAgencyManager;

    // Display label: ADMIN/OPS always shows their role; agency owners show membership context
    const displayRole = isGlobalAdmin ? user?.role : isAgencyOwner ? 'Agency Owner' : isAgencyManager ? 'Agency Manager' : user?.role;

    const routes = [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, show: true },
        // Recruiting Isolation
        { label: 'Recruiting Pipeline', href: '/recruiting', icon: Users, show: (isRecruiter || isManager) && !isAgencyLevel },

        // Agency owner/manager links — scoped to their agency
        { label: 'My Team', href: '/agency/team', icon: UserPlus, show: isAgencyLevel },

        { label: 'Book of Business', href: '/clients', icon: Briefcase, show: isNotRecruiter },

        // Operations 
        { label: 'Earnings', href: '/commissions', icon: CreditCard, show: isNotRecruiter },

        // Agency owner compensation view
        { label: 'Agency Compensation', href: '/agency/compensation', icon: Wallet, show: isAgencyOwner },

        // Agency owner marketing view — uses same route, scoped by API
        { label: 'Marketing Analytics', href: '/admin/marketing/ad-performance', icon: Activity, show: isAgencyLevel && !isOps },

        // Admins & Ops exclusive — hidden from agency owners
        { label: 'Payroll', href: '/admin/payroll', icon: Wallet, show: isOps && !isAgencyLevel },
        { label: 'Marketing Analytics', href: '/admin/marketing/ad-performance', icon: Activity, show: isOps && !isAgencyLevel },
        { label: 'Agency Management', href: '/admin/agencies', icon: Briefcase, show: isOps && !isAgencyLevel },
        { label: 'Meta Coast HQ', href: '/admin/internal-team', icon: Building, show: isOps && !isAgencyLevel },
        { label: 'User Management', href: '/admin/users', icon: Shield, show: isOps && !isAgencyLevel },
        { label: 'Agent Onboarding', href: '/admin/agent-onboarding', icon: Users, show: isOps && !isAgencyLevel },
        { label: 'Lead Sources', href: '/admin/lead-sources', icon: GitMerge, show: isOps && !isAgencyLevel },
        { label: 'Carrier Management', href: '/admin/carriers', icon: Database, show: isOps && !isAgencyLevel },
        { label: 'Imports & Sync', href: '/carrier-imports', icon: Database, show: isOps && !isAgencyLevel },
        { label: 'Leaderboard', href: '/leaderboards', icon: FileText, show: isNotRecruiter },
    ];

    const visibleRoutes = routes.filter(r => r.show);

    return (
        <aside className="w-[260px] bg-brand-navy flex-shrink-0 min-h-screen flex flex-col border-r border-white/5 relative z-20">
            <div className="h-[72px] flex items-center justify-center px-4 bg-transparent border-b border-white/5">
                <img src="/mcf_logo_final_transparent.png" alt="Meta Coast Financial" className="h-[38px] w-auto object-contain opacity-90 transition-opacity hover:opacity-100" />
            </div>

            {isNotRecruiter && (
                <div className="p-5 border-b border-white/5">
                    <Link href="/clients/new" className="flex items-center justify-center gap-2 w-full bg-brand-accent hover:bg-emerald-700 text-white font-medium py-2.5 rounded-md transition-colors border border-transparent">
                        <Plus className="w-4 h-4" /> Add Client
                    </Link>
                </div>
            )}

            <nav className="flex-1 py-5 px-3 space-y-1 overflow-y-auto custom-scrollbar">
                {visibleRoutes.map((route) => {
                    const active = pathname.startsWith(route.href);
                    const Icon = route.icon;
                    return (
                        <Link
                            key={route.href}
                            href={route.href}
                            className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium outline-none ${
                                active 
                                    ? 'bg-brand-slate text-white' 
                                    : 'text-brand-muted hover:text-slate-200 hover:bg-brand-slate/50'
                            }`}
                        >
                            <Icon className={`h-[18px] w-[18px] ${active ? 'text-brand-accent' : 'text-slate-500 group-hover:text-slate-400'}`} strokeWidth={2} />
                            {route.label}
                        </Link>
                    );
                })}
            </nav>
            <div className="p-5 border-t border-white/5 flex flex-col gap-4 bg-transparent">
                <div className="flex flex-col px-1">
                    <span className="text-sm font-medium text-slate-200">{user?.first_name} {user?.last_name}</span>
                    <span className="text-[10px] font-medium tracking-wider text-brand-muted uppercase mt-0.5">{displayRole}</span>
                </div>
                <form action="/api/auth/logout" method="GET" className="w-full">
                    <button type="submit" className="w-full text-left text-sm text-slate-400 hover:text-slate-200 transition-colors px-1 py-1">
                        Sign Out
                    </button>
                </form>
            </div>
        </aside>
    );
}
