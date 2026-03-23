'use client';
import { useEffect, useState } from 'react';
import { Trophy, Zap } from 'lucide-react';

export function LiveWinTicker() {
    const [wins, setWins] = useState<any[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        fetch('/api/achievements/live')
            .then(res => res.json())
            .then(json => {
                if (json.ok && json.data) setWins(json.data);
            })
            .catch(() => {}); // Silently degrade
    }, []);

    useEffect(() => {
        if (wins.length <= 1) return;
        const interval = setInterval(() => {
            setCurrentIndex(prev => (prev + 1) % wins.length);
        }, 6000);
        return () => clearInterval(interval);
    }, [wins]);

    if (wins.length === 0) return null;
    const currentWin = wins[currentIndex];

    return (
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white flex items-center gap-3 overflow-hidden shadow-lg w-full mb-6 relative">
             <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 to-transparent pointer-events-none"></div>
             <div className="bg-emerald-500/20 text-emerald-400 p-1.5 rounded-full shrink-0 z-10 transition-transform duration-500 animate-pulse">
                 {currentWin.points > 50 ? <Trophy className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
             </div>
             <div key={currentWin.id + currentIndex} className="text-sm truncate fade-in z-10">
                 <span className="font-bold tracking-wide">{currentWin.agent_name}</span> 
                 <span className="text-slate-400 mx-2 text-xs uppercase tracking-wider font-bold">Unlocked</span> 
                 <span className="text-emerald-400 font-bold">{currentWin.achievement_name}</span>
             </div>
        </div>
    );
}
