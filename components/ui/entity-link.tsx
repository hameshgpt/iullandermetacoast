import React from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, Target, User, ShieldAlert } from 'lucide-react';

interface EntityLinkProps {
    entityType: 'POLICY_COMMISSION' | 'MANAGER_SIGNAL' | 'USER' | 'TASK' | string;
    entityId: string;
    label?: string;
    className?: string;
}

export function EntityLink({ entityType, entityId, label, className = '' }: EntityLinkProps) {
    if (!entityId) return null;

    let href = '#';
    let icon = <ArrowRight className="w-3 h-3" />;
    let defaultLabel = entityId.substring(0, 8) + '...';

    if (entityType === 'POLICY_COMMISSION') {
        href = `/admin/compensation?queue=NEEDS_REVIEW&highlight=${entityId}`;
        icon = <FileText className="w-3 h-3 text-brand-navy" />;
        defaultLabel = `Policy / ${defaultLabel}`;
    } else if (entityType === 'MANAGER_SIGNAL') {
        href = `/admin/manager-action?target_user=${entityId}`;
        icon = <Target className="w-3 h-3 text-brand-accent" />;
        defaultLabel = `Signal / ${defaultLabel}`;
    } else if (entityType === 'USER') {
        href = `/admin/manager-action?target_user=${entityId}`;
        icon = <User className="w-3 h-3 text-brand-navy" />;
        defaultLabel = `User / ${defaultLabel}`;
    } else if (entityType === 'TASK') {
        href = `/admin/tasks?highlight=${entityId}`;
        icon = <ShieldAlert className="w-3 h-3 text-amber-500" />;
        defaultLabel = `Task / ${defaultLabel}`;
    }

    return (
        <Link 
            href={href} 
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 hover:bg-slate-800/40 hover:border-slate-600 transition-colors text-[11px] font-medium text-slate-400 tracking-wide ${className}`}
        >
            {icon}
            {label || defaultLabel}
            <ArrowRight className="w-3 h-3 opacity-50 ml-1" />
        </Link>
    );
}
