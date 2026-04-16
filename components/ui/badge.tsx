import * as React from 'react';
import { ShieldAlert, TriangleAlert, Target, TrendingDown, User, Clock, CheckCircle2, Circle } from 'lucide-react';

export type BadgeVariant = 'active' | 'pending' | 'review' | 'issue' | 'info' | 'neutral';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: BadgeVariant;
    statusType?: 'task' | 'signal' | 'priority' | 'type';
    statusValue?: string;
}

export function Badge({ children, variant = 'neutral', statusType, statusValue, className = '', ...props }: BadgeProps) {
    const base = "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide border";
    
    // 1. Explicit display dictionary mapped deliberately bypassing automated heuristic capitalization
    const displayMap: Record<string, string> = {
        'IN_FORCE': 'In Force',
        'POST_DATED': 'Post Dated',
        'PENDING_OPS_VERIFICATION': 'Pending Ops Verification',
        'COMP_REVIEW': 'Comp Review',
        'WEAK_MARGIN': 'Margin Weak',
        'CRITICAL_UNDER': 'Critical Pace',
        'BEHIND_PACE': 'Behind Pace',
        'PACING_INTERVENTION': 'Pacing Intervention',
        'MARGIN_REVIEW': 'Margin Review',
        'AWAITING_UNDERWRITING': 'Awaiting Underwriting',
        'CLIENT_DECLINED': 'Client Declined',
        'NEEDS_REVIEW': 'Needs Review',
        'IN_PROGRESS': 'In Progress',
        'DONE': 'Done'
    };

    const formatStatus = (val: string) => displayMap[val] || val.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');

    // 1. Domain-Specific Rendering Map
    if (statusType && statusValue) {
        const val = statusValue;
        if (statusType === 'task') {
            if (val === 'DONE') return <span className={`${base} bg-emerald-50/50 text-emerald-700 border-emerald-200/50 ${className}`} {...props}><CheckCircle2 className="w-2.5 h-2.5 mr-1" /> {formatStatus(val)}</span>;
            if (val === 'IN_PROGRESS') return <span className={`${base} bg-amber-50/50 text-amber-700 border-amber-200/50 ${className}`} {...props}><Clock className="w-2.5 h-2.5 mr-1" /> {formatStatus(val)}</span>;
            return <span className={`${base} bg-rose-50/50 text-rose-700 border-rose-200/50 ${className}`} {...props}><Circle className="w-2.5 h-2.5 mr-1" /> {formatStatus(val)}</span>;
        }

        if (statusType === 'signal') {
            if (val === 'COMP_REVIEW') return <span title="Performance metrics may be incomplete until compensation review items are resolved." className={`${base} bg-slate-50 text-slate-600 border-slate-200 cursor-help ${className}`} {...props}><Clock className="w-2.5 h-2.5 mr-1" /> Metrics Pending Comp Review</span>;
            if (val === 'CRITICAL_UNDER') return <span className={`${base} bg-rose-50 text-rose-700 border-rose-100 ${className}`} {...props}><TriangleAlert className="w-2.5 h-2.5 mr-1" /> Critical Pace</span>;
            if (val === 'BEHIND_PACE') return <span className={`${base} bg-amber-50 text-amber-700 border-amber-100 ${className}`} {...props}><TrendingDown className="w-2.5 h-2.5 mr-1" /> Behind Pace</span>;
            if (val === 'WEAK_MARGIN') return <span className={`${base} bg-amber-50/50 text-amber-700 border-amber-100/50 ${className}`} {...props}><Target className="w-2.5 h-2.5 mr-1" /> Margin Weak</span>;
            return <span className={`${base} bg-slate-50 text-slate-600 border-slate-200 ${className}`} {...props}>{formatStatus(val)}</span>;
        }

        if (statusType === 'priority') {
            if (val === 'CRITICAL') return <span className={`${base} bg-rose-50 text-rose-700 border-rose-100 ${className}`} {...props}>{formatStatus(val)}</span>;
            if (val === 'HIGH') return <span className={`${base} bg-amber-50 text-amber-700 border-amber-100 ${className}`} {...props}>{formatStatus(val)}</span>;
            if (val === 'MEDIUM') return <span className={`${base} bg-slate-50 gap-1 text-slate-600 border-slate-200 ${className}`} {...props}>{formatStatus(val)}</span>;
            return <span className={`${base} bg-slate-50 text-slate-500 border-slate-200/50 ${className}`} {...props}>{formatStatus(val)}</span>;
        }

        if (statusType === 'type') {
            if (val === 'COMP_REVIEW') return <span className={`${base} bg-rose-50 text-rose-700 border-rose-100 ${className}`} {...props}><ShieldAlert className="w-2.5 h-2.5 mr-1.5" /> Comp Review</span>;
            if (val === 'PACING_INTERVENTION') return <span className={`${base} bg-amber-50 text-amber-700 border-amber-100 ${className}`} {...props}><Target className="w-2.5 h-2.5 mr-1.5" /> Pacing Intervention</span>;
            if (val === 'MARGIN_REVIEW') return <span className={`${base} bg-amber-50/50 text-amber-700 border-amber-100/50 ${className}`} {...props}><Target className="w-2.5 h-2.5 mr-1.5" /> Margin Review</span>;
            return <span className={`${base} bg-slate-50 text-slate-500 border-slate-200 ${className}`} {...props}><User className="w-2.5 h-2.5 mr-1.5" /> {formatStatus(val)}</span>;
        }
    }

    // 2. Fallback to standard explicit Variants
    const variantStyles = {
        active: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
        pending: 'bg-amber-50/50 text-amber-700 border border-amber-200/50',
        review: 'bg-amber-50 text-amber-700 border border-amber-200',
        issue: 'bg-rose-50 text-rose-700 border border-rose-100',
        info: 'bg-slate-50 text-slate-600 border border-slate-200',
        neutral: 'bg-slate-50/50 text-slate-500 border border-slate-200/50',
    };

    return (
        <span 
            className={`${base} ${variantStyles[variant]} ${className}`}
            {...props}
        >
            {children}
        </span>
    );
}
