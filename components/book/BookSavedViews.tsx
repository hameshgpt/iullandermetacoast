'use client';

import React from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { LayoutDashboard, AlertTriangle, ShieldAlert, Activity, Users, Settings, Star } from 'lucide-react';

const views = [
    { name: 'Default', icon: LayoutDashboard },
    { name: 'Carrier Risk', icon: ShieldAlert },
    { name: 'Chargeback Risk', icon: AlertTriangle },
    { name: 'Persistency Risk', icon: Activity },
    { name: 'Producer Quality', icon: Users },
    { name: 'System Health', icon: Settings },
    { name: 'Watchlist', icon: Star },
];

export function BookSavedViews({ activeView }: { activeView: string }) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const handleViewChange = (viewName: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (viewName === 'Default') {
            params.delete('view');
        } else {
            params.set('view', viewName);
        }
        
        // When changing views, we clear drilldown params to reset the context
        params.delete('carrier_id');
        params.delete('organization_id');
        params.delete('target_user_id');

        router.push(pathname + '?' + params.toString());
    };

    return (
        <div className="flex space-x-2 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide">
            {views.map((v) => {
                const Icon = v.icon;
                const isActive = activeView === v.name;
                return (
                    <button
                        key={v.name}
                        onClick={() => handleViewChange(v.name)}
                        className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors shadow-xl border ${
                            isActive 
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800/40 hover:text-slate-100'
                        }`}
                    >
                        <Icon className={`w-3.5 h-3.5 mr-1.5 ${isActive ? 'text-indigo-500' : 'text-slate-500'}`} />
                        {v.name}
                    </button>
                );
            })}
        </div>
    );
}
