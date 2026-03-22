import * as React from 'react';

export type BadgeVariant = 'active' | 'pending' | 'issue' | 'info' | 'neutral';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: BadgeVariant;
}

export function Badge({ children, variant = 'neutral', className = '', ...props }: BadgeProps) {
    const variantStyles = {
        active: 'bg-emerald-100/80 text-emerald-800 border border-emerald-200/50',
        pending: 'bg-amber-100/80 text-amber-800 border border-amber-200/50',
        issue: 'bg-red-100/80 text-red-800 border border-red-200/50',
        info: 'bg-blue-100/80 text-blue-800 border border-blue-200/50',
        neutral: 'bg-slate-100 text-slate-700 border border-slate-200',
    };

    return (
        <span 
            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${variantStyles[variant]} ${className}`}
            {...props}
        >
            {children}
        </span>
    );
}
