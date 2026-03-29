import React from 'react';

export function LoadingPulse({ rows = 3, label = 'Loading configuration...', cardHeight = 'h-96' }: { rows?: number, label?: string, cardHeight?: string }) {
    return (
        <div className="w-full flex flex-col space-y-6 animate-pulse p-6">
            <div className="flex items-center gap-4">
                <div className="h-10 w-64 bg-slate-200 rounded" />
                <span className="text-xs font-semibold text-slate-400 capitalize tracking-wider">{label}</span>
            </div>
            
            <div className={`w-full ${cardHeight} bg-slate-100 rounded-xl border border-slate-200/50`} />

            {rows > 1 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {Array.from({ length: rows }).map((_, i) => (
                        <div key={i} className="h-32 bg-slate-100 rounded-xl border border-slate-200/50" />
                    ))}
                </div>
            )}
        </div>
    );
}
