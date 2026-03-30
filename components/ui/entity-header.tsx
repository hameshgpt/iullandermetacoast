import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface EntityHeaderProps {
    title: string | React.ReactNode;
    subtitle?: string;
    badge?: React.ReactNode;
    backHref?: string;
    backLabel?: string;
    actions?: React.ReactNode;
}

export function EntityHeader({ title, subtitle, badge, backHref, backLabel = 'Back', actions }: EntityHeaderProps) {
    return (
        <div className="mb-6 space-y-4" data-testid="entity-header">
            {backHref && (
                <Link 
                    href={backHref}
                    className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-brand-slate transition-colors"
                >
                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                    {backLabel}
                </Link>
            )}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold tracking-tight text-brand-navy" data-testid="entity-header-title">{title}</h1>
                        {badge && <div>{badge}</div>}
                    </div>
                    {subtitle && <p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>}
                </div>
                {actions && (
                    <div className="flex items-center gap-3 self-start">
                        {actions}
                    </div>
                )}
            </div>
        </div>
    );
}
