import * as React from 'react';

interface StatCardProps {
    title: string;
    value: React.ReactNode;
    icon?: React.ReactNode;
    description?: React.ReactNode;
    trendVariant?: 'up' | 'down' | 'neutral';
    accentColor?: 'primary' | 'secondary' | 'success' | 'neutral';
    size?: 'default' | 'large';
}

export function StatCard({ title, value, icon, description, trendVariant = 'neutral', accentColor = 'neutral', size = 'default' }: StatCardProps) {
    const trendColors = {
        up: 'text-green-600',
        down: 'text-red-600',
        neutral: 'text-slate-500'
    };

    const accentStyles = {
        primary: 'border-t-4 border-t-brand-navy',
        secondary: 'border-t-4 border-t-brand-slate',
        success: 'border-t-4 border-t-emerald-600',
        neutral: ''
    };

    const iconColors = {
        primary: 'text-brand-navy',
        secondary: 'text-brand-slate',
        success: 'text-emerald-600',
        neutral: 'text-slate-400 group-hover:text-brand-accent'
    };

    const isLarge = size === 'large';

    return (
        <div className={`bg-white rounded-xl shadow-sm border border-slate-200/60 ${isLarge ? 'p-6' : 'p-5'} flex flex-col gap-4 relative overflow-hidden group hover:shadow-md transition-all ${accentStyles[accentColor]}`} data-testid="stat-card">
            <div className="flex items-start justify-between">
                <span className={`${isLarge ? 'text-sm font-semibold' : 'text-sm font-medium'} text-slate-600`}>{title}</span>
                {icon && <span className={`transition-colors ${iconColors[accentColor]}`}>{icon}</span>}
            </div>
            
            <div className="flex items-baseline gap-2">
                <div className={`${isLarge ? 'text-4xl' : 'text-3xl'} font-bold tracking-tight text-slate-900`}>{value}</div>
            </div>

            {description && (
                <div className={`text-xs ${trendColors[trendVariant]}`}>
                    {description}
                </div>
            )}
            
            {/* Subtle background glow */}
            <div className="absolute -right-6 -bottom-6 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity duration-500 pointer-events-none transform group-hover:scale-110">
                {icon ? (
                    <div className={`${isLarge ? 'w-40 h-40' : 'w-32 h-32'} flex items-center justify-center -rotate-12`}>
                        {React.cloneElement(icon as React.ReactElement, { className: 'w-full h-full' })}
                    </div>
                ) : (
                    <div className={`${isLarge ? 'w-40 h-40' : 'w-32 h-32'} rounded-full bg-slate-900 -rotate-12 blur-2xl`} />
                )}
            </div>
        </div>
    );
}
