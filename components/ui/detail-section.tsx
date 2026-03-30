import * as React from 'react';

interface DetailSectionProps {
    title: string;
    children: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}

export function DetailSection({ title, children, action, className = '' }: DetailSectionProps) {
    return (
        <section className={`bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden ${className}`}>
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="text-base font-semibold text-brand-navy">{title}</h3>
                {action && <div>{action}</div>}
            </div>
            <div className="p-5">
                {children}
            </div>
        </section>
    );
}

// Auxiliary generic primitive for standard key-value grids uniformly mapped inside DetailSection
interface DetailFieldProps {
    label: string;
    value: React.ReactNode;
    colSpan?: 1 | 2;
}

export function DetailField({ label, value, colSpan = 1 }: DetailFieldProps) {
    return (
        <div className={`flex flex-col ${colSpan === 2 ? 'sm:col-span-2' : ''}`}>
            <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">{label}</dt>
            <dd className="text-sm text-slate-900 font-medium">
                {value !== null && value !== undefined && value !== '' ? value : <span className="text-slate-400 italic">None</span>}
            </dd>
        </div>
    );
}
