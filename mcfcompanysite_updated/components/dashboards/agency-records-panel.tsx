'use client';

import { useEffect, useState } from 'react';
import { Trophy, CalendarDays, Award, Star, TrendingUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export function AgencyRecordsPanel() {
    const [records, setRecords] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchRecords = async () => {
            try {
                const res = await fetch('/api/agency-records');
                const data = await res.json();
                if (data.ok && data.data) {
                    setRecords(data.data);
                }
            } catch(e) {
                // Silently degrade — non-critical background widget
            } finally {
                setLoading(false);
            }
        };
        fetchRecords();
    }, []);

    const RECORD_LABELS: Record<string, { label: string, icon: any, format: 'currency' | 'number' }> = {
        'LARGE_SINGLE_PREMIUM': { label: 'Largest Single Premium (All-Time)', icon: Star, format: 'currency' },
        'HIGHEST_PREMIUM_MONTH': { label: 'Highest Premium in a Month', icon: Trophy, format: 'currency' },
        'HIGHEST_PREMIUM_WEEK': { label: 'Highest Premium in a Week', icon: TrendingUp, format: 'currency' },
        'HIGHEST_PREMIUM_DAY': { label: 'Highest Premium in a Day', icon: TrendingUp, format: 'currency' },
        'MOST_DEALS_MONTH': { label: 'Most Deals in a Month', icon: Award, format: 'number' },
        'MOST_DEALS_WEEK': { label: 'Most Deals in a Week', icon: Award, format: 'number' },
        'MOST_DEALS_DAY': { label: 'Most Deals in a Day', icon: Award, format: 'number' }
    };

    const orderedTypes = [
        'LARGE_SINGLE_PREMIUM', 
        'HIGHEST_PREMIUM_MONTH', 
        'HIGHEST_PREMIUM_WEEK', 
        'HIGHEST_PREMIUM_DAY', 
        'MOST_DEALS_MONTH', 
        'MOST_DEALS_WEEK', 
        'MOST_DEALS_DAY'
    ];

    if (loading) {
        return (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm min-h-[300px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    // Map existing records into the ordered list
    const mapped = orderedTypes.map(type => {
        const existing = records.find(r => r.record_type === type);
        return { type, record: existing || null };
    });

    const formatVal = (val: number, type: 'currency' | 'number') => {
        if (type === 'currency') return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(val);
        return val.toString();
    };

    return (
        <div className="mb-8">
            <div className="flex items-center gap-3 mb-4 px-1">
                <Trophy className="h-6 w-6 text-brand-blue" />
                <h2 className="text-xl font-black text-brand-navy tracking-tight">Agency Production Records</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {mapped.map(({ type, record }, index) => {
                    const meta = RECORD_LABELS[type];
                    const Icon = meta.icon;
                    // Make the first tile (All Time) double wide
                    const isFeatured = index === 0;

                    return (
                        <div key={type} className={`bg-white rounded-xl border ${isFeatured ? 'col-span-1 md:col-span-2 lg:col-span-2 border-brand-blue/30 shadow-md bg-gradient-to-br from-white to-blue-50/30' : 'border-slate-200 shadow-sm'} p-5 relative overflow-hidden group hover:border-brand-blue/50 transition-colors`}>
                            {/* Subtle background icon */}
                            <Icon className={`absolute -right-4 -bottom-4 w-24 h-24 text-slate-100 group-hover:text-blue-50/50 transition-colors pointer-events-none ${isFeatured ? 'text-blue-50' : ''}`} />
                            
                            <div className="relative z-10 flex flex-col h-full">
                                <div className="flex items-center gap-2 mb-3">
                                    <div className={`p-2 rounded-lg ${isFeatured ? 'bg-brand-blue text-white' : 'bg-slate-100 text-slate-600'}`}>
                                        <Icon className="h-4 w-4" />
                                    </div>
                                    <p className={`text-sm font-semibold ${isFeatured ? 'text-brand-blue' : 'text-slate-600'}`}>{meta.label}</p>
                                </div>
                                
                                {record ? (
                                    <div className="mt-auto pt-2">
                                        <div className={`font-black tracking-tight ${isFeatured ? 'text-4xl text-brand-navy' : 'text-3xl text-slate-900'}`}>
                                            {formatVal(Number(record.value), meta.format)}
                                        </div>
                                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                                            <span className="text-sm font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                                {record.agent_name}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
                                                <CalendarDays className="h-3.5 w-3.5" />
                                                {formatDistanceToNow(new Date(record.achieved_at), { addSuffix: true })}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mt-auto pt-4 pb-2">
                                        <p className="text-sm font-bold text-slate-400 italic">Record unconquered</p>
                                        <div className="mt-3 pt-3 border-t border-slate-50">
                                            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Awaiting Production</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
