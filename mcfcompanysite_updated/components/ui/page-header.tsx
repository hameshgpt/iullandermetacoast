import * as React from 'react';

interface PageHeaderProps {
    title: React.ReactNode;
    description?: React.ReactNode;
    actions?: React.ReactNode;
    secondaryActions?: React.ReactNode;
}

export function PageHeader({ title, description, actions, secondaryActions }: PageHeaderProps) {
    return (
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
            <div className="flex flex-col gap-1 max-w-2xl">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    {title}
                </h1>
                {description && (
                    <p className="text-sm font-medium text-slate-500 leading-relaxed">
                        {description}
                    </p>
                )}
                {secondaryActions && (
                    <div className="mt-2 flex items-center gap-3">
                        {secondaryActions}
                    </div>
                )}
            </div>
            {actions && (
                <div className="flex items-center gap-3 shrink-0">
                    {actions}
                </div>
            )}
        </div>
    );
}
