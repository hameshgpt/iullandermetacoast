import * as React from 'react';
import { ShieldAlert, TriangleAlert, Target, TrendingDown, User, Clock, CheckCircle2, Circle } from 'lucide-react';

export type BadgeVariant = 'active' | 'pending' | 'issue' | 'info' | 'neutral';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: BadgeVariant;
    statusType?: 'task' | 'signal' | 'priority' | 'type';
    statusValue?: string;
}

export function Badge({ children, variant = 'neutral', statusType, statusValue, className = '', ...props }: BadgeProps) {
    // 1. Domain-Specific Rendering Map
    if (statusType && statusValue) {
        if (statusType === 'task') {
            const val = statusValue.toUpperCase();
            if (val === 'DONE') return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-emerald-100/80 text-emerald-800 border-emerald-200/50 ${className}`} {...props}><CheckCircle2 className="w-3 h-3 mr-1" /> {val.replace('_', ' ')}</span>;
            if (val === 'IN_PROGRESS') return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-amber-100/80 text-amber-800 border-amber-200/50 ${className}`} {...props}><Clock className="w-3 h-3 mr-1" /> {val.replace('_', ' ')}</span>;
            return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-rose-50 text-rose-700 border-rose-200 ${className}`} {...props}><Circle className="w-3 h-3 mr-1" /> {val.replace('_', ' ')}</span>;
        }

        if (statusType === 'signal') {
            const val = statusValue.toUpperCase();
            if (val === 'COMP_REVIEW') return <span title="Performance metrics may be incomplete until compensation review items are resolved." className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border bg-slate-100 text-slate-700 border-slate-300 uppercase tracking-widest cursor-help ${className}`} {...props}><Clock className="w-3 h-3 mr-1" /> Metrics Pending Comp Review</span>;
            if (val === 'CRITICAL_UNDER') return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border bg-rose-100 text-rose-800 border-rose-200 uppercase tracking-widest ${className}`} {...props}><TriangleAlert className="w-3 h-3 mr-1" /> Critical Pace</span>;
            if (val === 'BEHIND_PACE') return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border bg-orange-100 text-orange-800 border-orange-200 uppercase tracking-widest ${className}`} {...props}><TrendingDown className="w-3 h-3 mr-1" /> Behind Pace</span>;
            if (val === 'WEAK_MARGIN') return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border bg-amber-100 text-amber-800 border-amber-200 uppercase tracking-widest ${className}`} {...props}><Target className="w-3 h-3 mr-1" /> Margin Weak</span>;
            return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border bg-slate-100 text-slate-800 border-slate-200 uppercase tracking-widest ${className}`} {...props}>{val.replace('_', ' ')}</span>;
        }

        if (statusType === 'priority') {
            const val = statusValue.toUpperCase();
            if (val === 'CRITICAL') return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-rose-100 text-rose-800 border-rose-200 ${className}`} {...props}>{val}</span>;
            if (val === 'HIGH') return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-orange-100 text-orange-800 border-orange-200 ${className}`} {...props}>{val}</span>;
            if (val === 'MEDIUM') return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-blue-100 text-blue-800 border-blue-200 ${className}`} {...props}>{val}</span>;
            return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border bg-slate-100 text-slate-600 border-slate-200 ${className}`} {...props}>{val}</span>;
        }

        if (statusType === 'type') {
            const val = statusValue.toUpperCase();
            if (val === 'COMP_REVIEW') return <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold border bg-rose-50 text-rose-600 border-rose-200 uppercase tracking-widest ${className}`} {...props}><ShieldAlert className="w-3 h-3 mr-1" /> {val}</span>;
            if (val === 'PACING_INTERVENTION') return <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold border bg-orange-50 text-orange-600 border-orange-200 uppercase tracking-widest ${className}`} {...props}><Target className="w-3 h-3 mr-1" /> {val}</span>;
            if (val === 'MARGIN_REVIEW') return <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold border bg-amber-50 text-amber-600 border-amber-200 uppercase tracking-widest ${className}`} {...props}><Target className="w-3 h-3 mr-1" /> {val}</span>;
            return <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold border bg-slate-50 text-slate-600 border-slate-200 uppercase tracking-widest ${className}`} {...props}><User className="w-3 h-3 mr-1" /> {val.replace('_', ' ')}</span>;
        }
    }

    // 2. Fallback to standard explicit Variants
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
