'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser, hasCapability } from '@/hooks/use-user';
import {
    LayoutDashboard, Users, FileText, FileSignature,
    Briefcase, CalendarClock, Shield, Database,
    CreditCard, Plus, GitMerge
} from 'lucide-react';

export function Sidebar() {
    const { data: user } = useUser();
    const pathname = usePathname();

    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const isManager = hasCapability(user, ['MANAGER', 'ADMIN', 'OPS']);
    const isRecruiter = user?.role === 'RECRUITER';
    const isNotRecruiter = user?.role !== 'RECRUITER';

    const routes = [
        { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, show: true },
        // Recruiting Isolation
        { label: 'Recruiting Pipeline', href: '/recruiting', icon: Users, show: isRecruiter || isManager },
        { label: 'Book of Business', href: '/clients', icon: Briefcase, show: isNotRecruiter },

        // Operations 
        { label: 'Earnings', href: '/commissions', icon: CreditCard, show: isNotRecruiter },

        // Admins & Ops exclusive
        { label: 'User Management', href: '/admin/users', icon: Shield, show: isOps },
        { label: 'Lead Sources', href: '/admin/lead-sources', icon: GitMerge, show: isOps },
        { label: 'Carrier Management', href: '/admin/carriers', icon: Database, show: isOps },
        { label: 'Imports & Sync', href: '/carrier-imports', icon: Database, show: isOps },
        { label: 'Leaderboard', href: '/leaderboards', icon: FileText, show: isNotRecruiter },
    ];

    const visibleRoutes = routes.filter(r => r.show);

    return (
        <aside className="w-[260px] bg-brand-navy flex-shrink-0 min-h-screen flex flex-col border-r border-brand-slate/80 shadow-2xl relative z-20">
            <div className="h-[72px] flex items-center justify-center px-4 bg-brand-navy/95 backdrop-blur shadow-sm border-b border-white/5">
                <img src="/mcf_logo_final_transparent.png" alt="Meta Coast Financial" className="h-[38px] w-auto object-contain opacity-95 transition-opacity hover:opacity-100" />
            </div>

            {isNotRecruiter && (
                <div className="p-5 border-b border-white/5">
                    <Link href="/clients/new" className="flex items-center justify-center gap-2 w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-lg shadow-sm transition-all duration-200 border border-emerald-500 hover:shadow-emerald-900/20 hover:shadow-lg active:scale-[0.98]">
                        <Plus className="w-4 h-4 text-emerald-100" /> Add Client
                    </Link>
                </div>
            )}

            <nav className="flex-1 py-5 px-3.5 space-y-1 overflow-y-auto custom-scrollbar">
                {visibleRoutes.map((route) => {
                    const active = pathname.startsWith(route.href);
                    const Icon = route.icon;
                    return (
                        <Link
                            key={route.href}
                            href={route.href}
                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-all duration-200 text-sm font-semibold outline-none ${
                                active 
                                    ? 'bg-white/10 text-white ring-1 ring-white/15 shadow-inner' 
                                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 ring-1 ring-transparent'
                            }`}
                        >
                            <Icon className={`h-[18px] w-[18px] ${active ? 'text-white' : 'text-slate-500 group-hover:text-slate-400'}`} strokeWidth={active ? 2.5 : 2} />
                            {route.label}
                        </Link>
                    );
                })}
            </nav>
            <div className="p-5 border-t border-white/5 flex flex-col gap-4 bg-brand-navy/60 backdrop-blur-sm">
                <div className="flex flex-col px-1">
                    <span className="text-sm font-bold text-slate-200 tracking-tight">{user?.first_name} {user?.last_name}</span>
                    <span className="text-[10px] font-bold tracking-widest text-brand-accent uppercase mt-0.5">{user?.role}</span>
                </div>
                <form action="/api/auth/logout" method="GET" className="w-full">
                    <button type="submit" className="w-full text-xs font-bold uppercase tracking-wider text-rose-400 hover:text-white transition-all duration-200 bg-rose-500/10 hover:bg-rose-500/20 py-2.5 rounded-lg border border-rose-500/20 shadow-sm flex items-center justify-center active:scale-[0.98]">
                        Sign Out
                    </button>
                </form>
            </div>
        </aside>
    );
}
