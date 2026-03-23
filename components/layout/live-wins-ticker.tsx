'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, Trophy } from 'lucide-react';

export function LiveWinsTicker() {
    const [wins, setWins] = useState<any[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        // Poll every 60s for new wins globally
        const fetchWins = async () => {
             try {
                 const res = await fetch('/api/achievements/live');
                 const data = await res.json();
                 if(data.ok && data.data) {
                     setWins(data.data);
                 }
             } catch (e) {
                 // Silently degrade — non-critical background widget
             }
        };

        fetchWins();
        const intv = setInterval(fetchWins, 60000);
        return () => clearInterval(intv);
    }, []);

    // Rotate through the wins locally every 5 seconds if multiple exist
    useEffect(() => {
        if(wins.length <= 1) return;
        const rotate = setInterval(() => {
            setCurrentIndex(prev => (prev + 1) % wins.length);
        }, 5000);
        return () => clearInterval(rotate);
    }, [wins.length]);

    if (wins.length === 0) return null;

    const current = wins[currentIndex];

    // Format elegantly
    const title = current.achievement_id.replace(/_/g, ' ').toUpperCase();

    return (
        <div className="w-full bg-zinc-900 dark:bg-black border-b border-primary/20 text-white py-1.5 px-4 overflow-hidden relative flex items-center justify-center h-10 shadow-[0_0_15px_rgba(212,175,55,0.1)]">
            <AnimatePresence mode="wait">
                <motion.div
                    key={current.id}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -20, opacity: 0 }}
                    transition={{ duration: 0.4, ease: "easeInOut" }}
                    className="flex items-center space-x-3 text-sm font-medium tracking-wide"
                >
                    <Trophy className="h-4 w-4 text-primary" />
                    <span>
                        <strong className="text-primary">{current.agent_name}</strong> just unlocked
                        <span className="mx-2 px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs">
                           {title}
                        </span>
                    </span>
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
