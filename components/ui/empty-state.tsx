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
    <div className="flex flex-col items-center justify-center p-8 text-center border border-slate-200 rounded-xl bg-slate-50/50">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white mb-4 shadow-sm border border-slate-200">
        {icon || <FolderOpen className="h-6 w-6 text-slate-400" />}
      </div>
      <h3 className="mt-2 text-sm font-bold text-slate-900">{title}</h3>
      {description && <p className="mt-1 text-[13px] font-medium text-slate-500 max-w-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
