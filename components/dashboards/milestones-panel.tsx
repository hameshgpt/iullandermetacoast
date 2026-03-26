'use client';

import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, AchievementDef } from '@/lib/constants/achievements';
import { Star, Lock, CheckCircle2 } from 'lucide-react';

export function MilestonesPanel() {
    const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/dashboards/achievements')
            .then(res => res.json())
            .then(json => {
                if (json.ok && json.data) {
                    const ids = new Set<string>();
                    json.data.forEach((ach: any) => ids.add(ach.achievement_id));
                    setUnlockedIds(ids);
                }
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const careerMilestones = ACHIEVEMENTS.filter(a => a.type === 'CAREER_WRITTEN');
    const recurringMilestones = ACHIEVEMENTS.filter(a => a.type === 'PERIOD_WRITTEN');

    if (loading) {
         return <div className="h-48 flex items-center justify-center border rounded-xl"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div></div>;
    }

    const renderMilestone = (m: AchievementDef) => {
        const isUnlocked = unlockedIds.has(m.id);
        
        return (
             <div key={m.id} className={`flex items-center gap-3 p-3 rounded-lg border ${isUnlocked ? 'bg-indigo-50/50 border-indigo-100' : 'bg-slate-50 border-slate-100 opacity-60'}`}>
                  <div className={`p-2 rounded-full ${isUnlocked ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200 text-slate-400'}`}>
                      {isUnlocked ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold truncate ${isUnlocked ? 'text-indigo-900' : 'text-slate-600'}`}>{m.name}</p>
                      <p className="text-xs font-semibold text-slate-500 truncate">{m.description}</p>
                  </div>
             </div>
        );
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-6">
             <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                 <h3 className="text-sm font-bold text-brand-navy flex items-center gap-2">
                     <Star className="w-4 h-4 text-indigo-500" />
                     Production Milestones
                 </h3>
             </div>
             
             <div className="p-6">
                 <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-3 pl-1">Career Achievements</h4>
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
                      {careerMilestones.map(renderMilestone)}
                 </div>

                 <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-3 pl-1">Recurring Goals (Day / Week / Month)</h4>
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {recurringMilestones.map(renderMilestone)}
                 </div>
             </div>
        </div>
    );
}
