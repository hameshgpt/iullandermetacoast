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
        primary: '',
        secondary: '',
        success: '',
        warning: 'bg-amber-50/10',
        neutral: ''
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
        <div className={`bg-white rounded-2xl shadow-[0_2px_16px_-6px_rgba(0,0,0,0.04)] border border-slate-100/60 flex flex-col justify-center relative transition-colors ${isLarge ? 'p-6 lg:p-8' : 'p-5 lg:p-6'} ${accentStyles[accentColor]}`} data-testid="stat-card">
            <div className="flex items-start justify-between mb-1.5">
                <span className="text-[13px] font-medium text-slate-500">{title}</span>
                {icon && <span className={`transition-colors ${iconColors[accentColor]}`}>{icon}</span>}
            </div>
            
            <div className="flex items-baseline gap-2">
                <div className={`${isLarge ? 'text-4xl lg:text-5xl font-normal' : 'text-2xl font-medium'} tracking-tight text-slate-900`}>{value}</div>
            </div>

            {description && (
                <div className={`mt-2 text-[12px] font-medium tracking-wide ${trendColors[trendVariant]}`}>
                    {description}
                </div>
            )}
        </div>
    );
}
