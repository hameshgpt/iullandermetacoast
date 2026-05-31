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
    <div className="flex flex-col items-center justify-center p-12 text-center border border-slate-800 rounded-2xl">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-800/50 mb-4 border border-slate-700">
        {icon || <FolderOpen className="h-6 w-6 text-slate-500" />}
      </div>
      <h3 className="mt-2 text-[14px] font-medium tracking-tight text-slate-300">{title}</h3>
      {description && <p className="mt-1 text-[13px] font-normal text-slate-400 max-w-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
