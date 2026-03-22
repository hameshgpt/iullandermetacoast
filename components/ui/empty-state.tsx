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
    <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed border-brand-border rounded-xl bg-brand-light">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white mb-4 shadow-sm border border-brand-border/50">
        {icon || <FolderOpen className="h-6 w-6 text-brand-accent" />}
      </div>
      <h3 className="mt-2 text-sm font-semibold text-brand-navy">{title}</h3>
      {description && <p className="mt-1 text-sm text-brand-muted max-w-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
