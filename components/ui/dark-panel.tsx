import * as React from 'react';

interface DarkPanelProps {
    children: React.ReactNode;
    title?: string;
    subtitle?: string;
    icon?: React.ReactNode;
    actions?: React.ReactNode;
    className?: string;
    noPadding?: boolean;
}

export function DarkPanel({ children, title, subtitle, icon, actions, className = '', noPadding = false }: DarkPanelProps) {
    return (
        <div className={`bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl ${noPadding ? '' : 'p-6'} ${className}`}>
            {(title || actions) && (
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 ${noPadding ? 'px-6 pt-6' : ''} pb-4 mb-4`}>
                    <div className="flex items-center gap-3">
                        {icon && (
                            <span className="p-2 bg-brand-navy/20 border border-brand-navy/30 rounded-lg text-brand-navy">
                                {icon}
                            </span>
                        )}
                        <div>
                            <h3 className="text-base font-bold text-slate-200">{title}</h3>
                            {subtitle && <p className="text-slate-500 text-xs mt-0.5">{subtitle}</p>}
                        </div>
                    </div>
                    {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
                </div>
            )}
            {noPadding ? <div className="px-6 pb-6">{children}</div> : children}
        </div>
    );
}
