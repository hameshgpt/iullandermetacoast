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
        up: 'text-green-600',
        down: 'text-red-600',
        neutral: 'text-slate-500'
    };

    const accentStyles = {
        primary: 'border-t-2 border-t-brand-navy shadow-sm',
        secondary: 'border-t-2 border-t-brand-slate shadow-sm',
        success: 'border-t-2 border-t-brand-accent shadow-sm',
        warning: 'border-t-2 border-t-amber-500 shadow-sm bg-amber-50/20',
        neutral: 'shadow-[0_1px_3px_0_rgba(0,0,0,0.02),0_1px_2px_-1px_rgba(0,0,0,0.03)]'
    };

    const iconColors = {
        primary: 'text-brand-navy',
        secondary: 'text-brand-slate',
        success: 'text-emerald-600',
        warning: 'text-amber-500',
        neutral: 'text-slate-400 group-hover:text-brand-accent'
    };

    const isLarge = size === 'large';

    return (
        <div className={`bg-white rounded-md border border-slate-200 ${isLarge ? 'p-6' : 'p-5'} flex flex-col gap-3 relative transition-colors hover:border-slate-300 ${accentStyles[accentColor]}`} data-testid="stat-card">
            <div className="flex items-start justify-between">
                <span className={`${isLarge ? 'text-sm font-semibold' : 'text-sm font-medium'} text-slate-600`}>{title}</span>
                {icon && <span className={`transition-colors ${iconColors[accentColor]}`}>{icon}</span>}
            </div>
            
            <div className="flex items-baseline gap-2">
                <div className={`${isLarge ? 'text-3xl' : 'text-2xl'} font-semibold tracking-tight text-slate-900`}>{value}</div>
            </div>

            {description && (
                <div className={`text-xs ${trendColors[trendVariant]}`}>
                    {description}
                </div>
            )}
        </div>
    );
}
