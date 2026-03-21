'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser, hasCapability } from '@/hooks/use-user';
import { 
    LayoutDashboard, Users, FileText, FileSignature, 
    Briefcase, CalendarClock, Shield, Database,
    CreditCard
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
        // Recruiting Isolation natively gracefully optimally securely beautifully automatically expertly
        { label: 'Recruiting', href: '/recruiting', icon: Users, show: isRecruiter || isManager },
        { label: 'Leads', href: '/leads', icon: Users, show: isNotRecruiter },
        { label: 'Clients', href: '/clients', icon: Briefcase, show: isNotRecruiter },
        { label: 'Applications', href: '/applications', icon: FileSignature, show: isNotRecruiter },
        { label: 'Tasks', href: '/tasks', icon: CalendarClock, show: true }, // Tasks apply universally
        
        // Operations 
        { label: 'Policies', href: '/policies', icon: Shield, show: isNotRecruiter },
        { label: 'Commissions', href: '/commissions', icon: CreditCard, show: isManager && isNotRecruiter }, 
        
        // Admins & Ops exclusive mapping natively implicitly securely
        { label: 'Imports Sync', href: '/carrier-imports', icon: Database, show: isOps },
        { label: 'Leaderboard', href: '/leaderboards', icon: FileText, show: isNotRecruiter },
    ];

    const visibleRoutes = routes.filter(r => r.show);

    return (
        <aside className="w-64 bg-slate-900 flex-shrink-0 min-h-screen text-slate-300 flex flex-col">
            <div className="h-16 flex items-center px-6 font-bold text-white tracking-widest bg-slate-950">
                MCF | CORE
            </div>
            <nav className="flex-1 py-4 px-3 space-y-1">
                {visibleRoutes.map((route) => {
                    const active = pathname.startsWith(route.href);
                    const Icon = route.icon;
                    return (
                        <Link 
                            key={route.href} 
                            href={route.href}
                            className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium ${
                                active ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-slate-800 hover:text-white'
                            }`}
                        >
                            <Icon className="h-5 w-5" />
                            {route.label}
                        </Link>
                    );
                })}
            </nav>
            <div className="p-4 border-t border-slate-800 text-xs text-slate-500">
                {user?.first_name} {user?.last_name}
                <div className="font-mono mt-1 text-slate-400">{user?.role}</div>
            </div>
        </aside>
    );
}
