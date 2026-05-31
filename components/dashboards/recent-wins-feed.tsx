'use client';
import { useEffect, useState } from 'react';
import { Trophy, Star, Zap, TrendingUp, Medal } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export function RecentWinsFeed() {
    const [wins, setWins] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/dashboards/wins')
            .then(res => res.json())
            .then(json => {
                if (json.ok && json.data) setWins(json.data);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return <div className="p-4 flex justify-center"><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-400"></div></div>;
    }

    if (wins.length === 0) {
        return (
             <div className="p-6 text-center text-sm font-semibold text-slate-500">
                 No recent wins broadcasted yet. Start closing to populate the feed!
             </div>
        );
    }

    const getIcon = (win: any) => {
         if (win.achievement_id.includes('RECORD')) return <Star className="w-4 h-4" />;
         if (win.achievement_id.includes('leader')) return <Crown className="w-4 h-4" />;
         if (win.threshold_value >= 50000) return <Trophy className="w-4 h-4" />;
         return <TrendingUp className="w-4 h-4" />;
    };

    return (
         <div className="divide-y divide-slate-800">
              {wins.slice(0, 5).map((win, i) => (
                  <div key={win.id} className="p-4 flex items-center justify-between hover:bg-slate-800/40 transition-colors">
                       <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-900/50 flex items-center justify-center text-indigo-400">
                                <Trophy className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-200">{win.agent_name} <span className="text-slate-400 font-semibold mx-1">unlocked</span> <span className="text-indigo-400">{win.achievement_name || 'New Record'}</span></p>
                                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                    {win.threshold_value ? `Value: ${win.threshold_value.toLocaleString()}` : ''}
                                </p>
                            </div>
                       </div>
                       <span className="text-xs font-bold text-slate-500">{formatDistanceToNow(new Date(win.created_at), { addSuffix: true })}</span>
                  </div>
              ))}
         </div>
    );
}

function Crown(props: any) {
    return <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/></svg>;
}
