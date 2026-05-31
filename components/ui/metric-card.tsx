import * as React from 'react';

interface MetricCardProps {
    label: string;
    value: React.ReactNode;
    subtext?: string;
    icon?: React.ReactNode;
    valueColor?: 'default' | 'teal' | 'amber' | 'red' | 'blue';
    className?: string;
}

const valueColors = {
    default: 'text-slate-100',
    teal: 'text-emerald-400',
    amber: 'text-amber-300',
    red: 'text-rose-400',
    blue: 'text-blue-400',
};

export function MetricCard({ label, value, subtext, icon, valueColor = 'default', className = '' }: MetricCardProps) {
    return (
        <div className={`bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all ${className}`}>
            {icon && (
                <div className="absolute top-0 right-0 p-4 opacity-5 text-slate-400">
                    {React.cloneElement(icon as React.ReactElement, { className: 'w-16 h-16' })}
                </div>
            )}
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">{label}</p>
            <p className={`text-2xl font-bold mt-2 ${valueColors[valueColor]}`}>{value}</p>
            {subtext && <span className="text-[10px] text-slate-500 mt-1 block">{subtext}</span>}
        </div>
    );
}
