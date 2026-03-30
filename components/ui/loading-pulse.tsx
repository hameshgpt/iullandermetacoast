import React from 'react';

export function LoadingPulse({ rows = 3, label = 'Synchronizing...', cardHeight = 'h-96' }: { rows?: number, label?: string, cardHeight?: string }) {
    return (
        <div className="w-full flex flex-col space-y-6 animate-pulse p-6">
            <div className="flex items-center gap-4">
                <div className="h-8 w-48 bg-slate-200/60 rounded" />
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</span>
            </div>
            
            <div className={`w-full ${cardHeight} bg-slate-50 rounded-xl border border-slate-200/60`} />

            {rows > 1 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {Array.from({ length: rows }).map((_, i) => (
                        <div key={i} className="h-32 bg-slate-50 rounded-xl border border-slate-200/60" />
                    ))}
                </div>
            )}
        </div>
    );
}
