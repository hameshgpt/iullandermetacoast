import * as React from 'react';

type StatusValue =
    | 'PAID' | 'DRAFT' | 'CLOSED' | 'HELD' | 'NEEDS_REVIEW' | 'POST_DATED'
    | 'CHARGEBACK' | 'ACTIVE' | 'SUSPENDED' | 'EXCLUDED' | 'PENDING'
    | 'COMMITTED' | 'IN_FORCE' | 'CANCELLED' | 'LAPSED' | 'PROCESSING'
    | 'COMPLETED' | 'FAILED' | 'APPROVED' | 'REJECTED' | 'OPEN'
    | string;

interface StatusBadgeProps {
    status: StatusValue;
    className?: string;
    size?: 'sm' | 'default';
}

const statusStyles: Record<string, string> = {
    // Positive / Success states
    PAID: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
    ACTIVE: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
    IN_FORCE: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
    COMMITTED: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
    COMPLETED: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
    APPROVED: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
    CLOSED: 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',

    // Neutral / Draft states
    DRAFT: 'bg-slate-800/50 text-slate-400 border-slate-700/50',
    PENDING: 'bg-slate-800/50 text-slate-400 border-slate-700/50',
    PROCESSING: 'bg-slate-800/50 text-slate-400 border-slate-700/50',
    OPEN: 'bg-slate-800/50 text-slate-400 border-slate-700/50',

    // Warning / Review states
    HELD: 'bg-amber-900/30 text-amber-400 border-amber-800/50',
    NEEDS_REVIEW: 'bg-amber-900/30 text-amber-400 border-amber-800/50',
    SUSPENDED: 'bg-amber-900/30 text-amber-400 border-amber-800/50',

    // Info / Blue states
    POST_DATED: 'bg-blue-900/30 text-blue-400 border-blue-800/50',

    // Danger / Error states
    CHARGEBACK: 'bg-rose-900/30 text-rose-400 border-rose-800/50',
    FAILED: 'bg-rose-900/30 text-rose-400 border-rose-800/50',
    CANCELLED: 'bg-rose-900/30 text-rose-400 border-rose-800/50',
    LAPSED: 'bg-rose-900/30 text-rose-400 border-rose-800/50',
    REJECTED: 'bg-rose-900/30 text-rose-400 border-rose-800/50',

    // Excluded
    EXCLUDED: 'bg-slate-800/30 text-slate-500 border-slate-700/30',
};

const displayMap: Record<string, string> = {
    IN_FORCE: 'In Force',
    POST_DATED: 'Post Dated',
    NEEDS_REVIEW: 'Needs Review',
};

function formatStatus(val: string): string {
    return displayMap[val] || val.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
}

export function StatusBadge({ status, className = '', size = 'default' }: StatusBadgeProps) {
    const style = statusStyles[status] || 'bg-slate-800/50 text-slate-400 border-slate-700/50';
    const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';

    return (
        <span className={`inline-flex items-center ${sizeClass} rounded-full font-semibold tracking-wide border whitespace-nowrap ${style} ${className}`}>
            {formatStatus(status)}
        </span>
    );
}
