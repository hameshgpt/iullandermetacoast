import * as React from 'react';

interface StatCardProps {
    title: string;
    value: React.ReactNode;
    icon?: React.ReactNode;
    description?: React.ReactNode;
    trendVariant?: 'up' | 'down' | 'neutral';
    accentColor?: 'primary' | 'secondary' | 'success' | 'warning' | 'neutral';
    size?: 'default' | 'large';
}

export function StatCard({ title, value, icon, description, trendVariant = 'neutral', accentColor = 'neutral', size = 'default' }: StatCardProps) {
    const trendColors = {
        up: 'text-emerald-400',
        down: 'text-rose-400',
        neutral: 'text-slate-500'
    };

    const accentStyles = {
        primary: '',
        secondary: '',
        success: '',
        warning: 'bg-amber-950/10',
        neutral: ''
    };

    const iconColors = {
        primary: 'text-slate-300',
        secondary: 'text-slate-400',
        success: 'text-emerald-400',
        warning: 'text-amber-400',
        neutral: 'text-slate-500 group-hover:text-slate-300'
    };

    const isLarge = size === 'large';

    return (
        <div className={`bg-slate-900 rounded-2xl shadow-xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-center relative ${isLarge ? 'p-6 lg:p-8' : 'p-5 lg:p-6'} ${accentStyles[accentColor]}`} data-testid="stat-card">
            <div className="flex items-start justify-between mb-1.5">
                <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">{title}</span>
                {icon && <span className={`transition-colors ${iconColors[accentColor]}`}>{icon}</span>}
            </div>
            
            <div className="flex items-baseline gap-2">
                <div className={`${isLarge ? 'text-4xl lg:text-5xl font-normal' : 'text-2xl font-medium'} tracking-tight text-slate-100`}>{value}</div>
            </div>

            {description && (
                <div className={`mt-2 text-[12px] font-medium tracking-wide ${trendColors[trendVariant]}`}>
                    {description}
                </div>
            )}
        </div>
    );
}
