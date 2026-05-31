'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, X } from 'lucide-react';

export function LiveWinsTicker() {
    const [winsQueue, setWinsQueue] = useState<any[]>([]);
    const [currentWin, setCurrentWin] = useState<any | null>(null);
    const [isHovered, setIsHovered] = useState(false);
    const processedIds = useRef<Set<string>>(new Set());

    useEffect(() => {
        // Poll every 60s for new wins globally
        const fetchWins = async () => {
             try {
                 const res = await fetch('/api/achievements/live');
                 const data = await res.json();
                 if(data.ok && data.data) {
                     // Filter only unseen wins to avoid spamming the queue on reload
                     const newWins = data.data.filter((w: any) => !processedIds.current.has(w.id));
                     if (newWins.length > 0) {
                         newWins.forEach((w: any) => processedIds.current.add(w.id));
                         setWinsQueue(prev => [...prev, ...newWins]);
                     }
                 }
             } catch (e) {
                 // Silently degrade — non-critical background widget
             }
        };

        fetchWins();
        const intv = setInterval(fetchWins, 60000);
        return () => clearInterval(intv);
    }, []);

    // Pop from queue when empty
    useEffect(() => {
        if (!currentWin && winsQueue.length > 0) {
            setCurrentWin(winsQueue[0]);
            setWinsQueue(prev => prev.slice(1));
        }
    }, [winsQueue, currentWin]);

    // Auto-dismiss current win after 5 seconds, pausing on hover
    useEffect(() => {
        if (!currentWin || isHovered) return;

        const timer = setTimeout(() => {
            setCurrentWin(null);
        }, 5000);

        return () => clearTimeout(timer);
    }, [currentWin, isHovered]);

    const title = currentWin?.achievement_id?.replace(/_/g, ' ').toUpperCase() || 'ACHIEVEMENT';

    return (
        <AnimatePresence>
            {currentWin && (
                <motion.div
                    key={currentWin.id}
                    initial={{ opacity: 0, y: 50, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 20, scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    className="fixed bottom-6 right-6 z-50 flex items-center max-w-sm bg-slate-900 shadow-2xl border border-slate-800 rounded-2xl p-4 overflow-hidden"
                    onMouseEnter={() => setIsHovered(true)}
                    onMouseLeave={() => setIsHovered(false)}
                >
                    <div className="flex-shrink-0 mr-4">
                        <div className="w-10 h-10 rounded-full bg-amber-900/20 flex items-center justify-center border border-amber-800/30 shadow-inner">
                            <Trophy className="h-4 w-4 text-amber-400" />
                        </div>
                    </div>
                    <div className="flex-1 min-w-0 pr-4">
                        <p className="text-[13px] font-semibold text-slate-200 truncate">
                            {currentWin.agent_name}
                        </p>
                        <p className="text-[12px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">
                            Just unlocked <span className="font-semibold text-slate-300">{title}</span>
                        </p>
                    </div>
                    <button 
                        onClick={() => setCurrentWin(null)}
                        className="absolute top-2 right-2 p-1 rounded-md text-slate-600 hover:text-slate-400 hover:bg-slate-800 transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                    {/* Subtle progress bar for auto-dismiss */}
                    {(!isHovered && currentWin) && (
                        <motion.div 
                            initial={{ width: '100%' }}
                            animate={{ width: '0%' }}
                            transition={{ duration: 5, ease: 'linear' }}
                            className="absolute bottom-0 left-0 h-[2px] bg-amber-400/40"
                        />
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
