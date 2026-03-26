'use client';
import { useEffect, useState } from 'react';
import { Target, TrendingUp, Flag } from 'lucide-react';

export function RecordChasePanel({ kpis }: { kpis: any }) {
    // 1. Target: Beat Best Day
    const currentDay = 0; // The KPI object currently doesn't export current day vs best day dynamically in the same way without checking today. However, we assume we just show the static target for now or $ deals needed.
    
    // Simplification for the chase: "Dollars to beat Best Day"
    const beatDayDiff = (kpis?.best_day_premium || 0) + 1;
    
    // 2. Deals needed to match Best Week
    const dealsNeededWeek = (kpis?.most_deals_week || 0) > 0 ? kpis.most_deals_week : 5;

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mt-6">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-brand-navy flex items-center gap-2">
                    <Target className="w-4 h-4 text-rose-500" />
                    Record Chase
                </h3>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex items-center gap-4 bg-rose-50/50 p-4 rounded-lg border border-rose-100/50">
                    <div className="bg-rose-100 text-rose-600 p-3 rounded-full">
                        <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-rose-800/60 uppercase tracking-widest mb-0.5">Beat Best Day</p>
                        <p className="text-lg font-black text-rose-900">${beatDayDiff.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-sm font-bold text-rose-700/60">Target</span></p>
                    </div>
                </div>
                
                <div className="flex items-center gap-4 bg-amber-50/50 p-4 rounded-lg border border-amber-100/50">
                    <div className="bg-amber-100 text-amber-600 p-3 rounded-full">
                        <Flag className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-amber-800/60 uppercase tracking-widest mb-0.5">Match Best Week Apps</p>
                        <p className="text-lg font-black text-amber-900">{dealsNeededWeek} Apps <span className="text-sm font-bold text-amber-700/60">Target</span></p>
                    </div>
                </div>
            </div>
        </div>
    );
}
