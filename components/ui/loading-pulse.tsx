import React from 'react';

export function LoadingPulse({ rows = 3, label = 'Synchronizing...', cardHeight = 'h-96' }: { rows?: number, label?: string, cardHeight?: string }) {
    return (
        <div className="w-full flex flex-col space-y-6 animate-pulse p-6">
            <div className="flex items-center gap-4">
                <div className="h-8 w-48 bg-slate-700/40 rounded" />
                <span className="text-[12px] font-medium text-slate-500 tracking-wide">{label}</span>
            </div>
            
            <div className={`w-full ${cardHeight} bg-slate-800/50 rounded-xl border border-slate-800`} />

            {rows > 1 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {Array.from({ length: rows }).map((_, i) => (
                        <div key={i} className="h-32 bg-slate-800/50 rounded-xl border border-slate-800" />
                    ))}
                </div>
            )}
        </div>
    );
}
