import * as React from 'react';
import { FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center border border-slate-200 border-dashed rounded-2xl bg-transparent sys-tbl-shell">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 mb-4 border border-slate-100 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.02)]">
        {icon || <FolderOpen className="h-6 w-6 text-slate-300" />}
      </div>
      <h3 className="mt-2 text-[14px] font-medium tracking-tight text-slate-700">{title}</h3>
      {description && <p className="mt-1 text-[13px] font-normal text-slate-400 max-w-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
