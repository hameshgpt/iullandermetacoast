'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { Trophy, Star, TrendingUp, X } from 'lucide-react';

export function AgentAchievementProvider() {
  const [celebrations, setCelebrations] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const { width, height } = useWindowSize();

  useEffect(() => {
    fetch('/api/achievements')
      .then(r => r.json())
      .then(res => {
        if(res.ok && res.data?.length > 0) {
          setCelebrations(res.data);
        }
      })
      .catch(() => {}); // Silently degrade
  }, []);

  if (celebrations.length === 0 || currentIndex >= celebrations.length) return null;

  const current = celebrations[currentIndex];
  // Reconstruct intensity from the ID/value internally if not sent by API easily
  // Or just map it locally since we know the mapping.
  // Actually, we can fetch the local constant to map `current.achievement_id` to its intensity,
  // but since we are doing it fully client side without the server passing intensity directly,
  // let's do a quick determination based on threshold.
  const isLarge = current.achievement_id.includes('50k') || current.achievement_id.includes('100k') || current.achievement_id.includes('250k') || current.achievement_id.includes('500k') || current.achievement_id.includes('750k') || current.achievement_id.includes('1m') || current.achievement_id.includes('leader_1');
  const isMedium = !isLarge && (current.achievement_id.includes('20k') || current.achievement_id.includes('10k'));

  const handleClose = async () => {
    // mark viewed
    await fetch('/api/achievements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [current.id] })
    }).catch(console.error);
    
    // go next
    setCurrentIndex(prev => prev + 1);
  };

  const IconToRender = current.achievement_id.includes('leader') ? Trophy : (isLarge ? Star : TrendingUp);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none p-4">
        {isLarge && (
           <div className="fixed inset-0 pointer-events-none z-[90]">
              <Confetti width={width} height={height} recycle={false} numberOfPieces={600} gravity={0.15} colors={['#A38350', '#d4af37', '#ffffff', '#222222', '#1a365d']} />
           </div>
        )}
        
        {/* Backdrop for explicit focus */}
        {(isLarge || isMedium) && (
            <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 0.6 }} 
               exit={{ opacity: 0 }} 
               className="fixed inset-0 bg-black/60 pointer-events-auto backdrop-blur-sm z-[95]"
               onClick={handleClose}
            />
        )}

        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 50 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: -50 }}
          transition={{ type: "spring", damping: 20, stiffness: 300 }}
          className={`relative z-[100] pointer-events-auto bg-white dark:bg-zinc-900 border overflow-hidden rounded-2xl shadow-2xl flex flex-col items-center justify-center p-8 text-center max-w-md w-full ${isLarge ? 'border-primary shadow-primary/20 ring-4 ring-primary/10' : 'border-zinc-200 dark:border-zinc-800'}`}
        >
          {/* Subtle background glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none" />

          <button onClick={handleClose} className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors">
             <X className="h-5 w-5" />
          </button>

          <div className={`p-4 rounded-full mb-6 ${isLarge ? 'bg-primary/20 text-primary animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'}`}>
            <IconToRender className={`h-8 w-8 ${isLarge ? 'text-primary' : ''}`} />
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white mb-2">
             Milestone Reached!
          </h2>
          
          <p className="text-zinc-600 dark:text-zinc-400 mb-6">
             You successfully unlocked <strong className="text-zinc-900 dark:text-white">{current.achievement_id.replace(/_/g, ' ').toUpperCase()}</strong>. Keep up the tremendous momentum.
          </p>

          <button 
             onClick={handleClose} 
             className="inline-flex items-center justify-center rounded-md text-sm transition-colors text-white h-11 px-8 w-full font-semibold group relative overflow-hidden bg-primary hover:bg-primary/90"
          >
             <span className="relative z-10">Continue Breaking Records</span>
             {isLarge && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:animate-[shimmer_1.5s_infinite]" />}
          </button>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
