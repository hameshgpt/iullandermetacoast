import * as React from 'react';

interface DetailSectionProps {
    title: string;
    children: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}

export function DetailSection({ title, children, action, className = '' }: DetailSectionProps) {
    return (
        <section className={`bg-slate-900 rounded-md shadow-xl border border-slate-800 overflow-hidden ${className}`}>
            <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-200">{title}</h3>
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
            <dt className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">{label}</dt>
            <dd className="text-sm text-slate-200 font-medium">
                {value !== null && value !== undefined && value !== '' ? value : <span className="text-slate-600 italic">None</span>}
            </dd>
        </div>
    );
}
