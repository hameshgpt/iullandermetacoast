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
        { label: 'Recruiting', href: '/recruiting', icon: Users, show: isRecruiter || isManager },
        { label: 'Book of Business', href: '/clients', icon: Briefcase, show: isNotRecruiter },
        
        // Operations 
        { label: 'Policies', href: '/policies', icon: Shield, show: isNotRecruiter },
        { label: 'Earnings', href: '/commissions', icon: CreditCard, show: isNotRecruiter }, 
        
        // Admins & Ops exclusive
        { label: 'User Management', href: '/admin/users', icon: Shield, show: isOps },
        { label: 'Lead Sources', href: '/admin/lead-sources', icon: GitMerge, show: isOps },
        { label: 'Carriers', href: '/admin/carriers', icon: Database, show: isOps },
        { label: 'Imports Sync', href: '/carrier-imports', icon: Database, show: isOps },
        { label: 'Leaderboard', href: '/leaderboards', icon: FileText, show: isNotRecruiter },
    ];

    const visibleRoutes = routes.filter(r => r.show);

    return (
        <aside className="w-64 bg-slate-900 flex-shrink-0 min-h-screen text-slate-300 flex flex-col border-r border-slate-800">
            <div className="h-[72px] flex items-center justify-center px-4 bg-brand-navy border-b border-brand-slate/50">
                <img src="/mcf_logo_final_transparent.png" alt="Meta Coast Financial" className="h-10 w-auto object-contain" />
            </div>
            
            {isNotRecruiter && (
                <div className="p-4 border-b border-slate-800/50">
                    <Link href="/clients/new" className="flex items-center justify-center gap-2 w-full bg-green-600 hover:bg-green-500 text-white font-semibold py-2.5 rounded-md shadow-sm transition-colors border border-green-500/50">
                        <Plus className="w-4 h-4" /> Add Client
                    </Link>
                </div>
            )}
            
            <nav className="flex-1 py-4 px-3 space-y-1">
                {visibleRoutes.map((route) => {
                    const active = pathname.startsWith(route.href);
                    const Icon = route.icon;
                    return (
                        <Link 
                            key={route.href} 
                            href={route.href}
                            className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium ${
                                active ? 'bg-brand-blue text-white border border-brand-slate shadow-sm' : 'hover:bg-slate-800 hover:text-white border border-transparent'
                            }`}
                        >
                            <Icon className="h-5 w-5" />
                            {route.label}
                        </Link>
                    );
                })}
            </nav>
            <div className="p-4 border-t border-slate-800 flex flex-col gap-4">
                <div className="text-xs text-slate-500 px-2">
                    <div className="font-medium text-slate-300">{user?.first_name} {user?.last_name}</div>
                    <div className="font-mono mt-0.5 text-slate-400 opacity-70">{user?.role}</div>
                </div>
                <form action="/api/auth/logout" method="GET" className="w-full">
                    <button type="submit" className="w-full text-sm font-semibold text-rose-400 hover:text-white transition-colors bg-rose-500/10 hover:bg-rose-500/20 py-2.5 rounded-md border border-rose-500/20 shadow-sm flex items-center justify-center">
                        Sign Out
                    </button>
                </form>
            </div>
        </aside>
    );
}
