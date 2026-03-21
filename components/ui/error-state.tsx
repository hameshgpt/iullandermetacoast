import * as React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  retry?: () => void;
  className?: string;
}

export function ErrorState({ title = 'Something went wrong', message, retry, className = '' }: ErrorStateProps) {
  return (
    <div className={`p-6 flex flex-col items-center justify-center text-center space-y-4 rounded-lg border border-red-200 bg-red-50/50 ${className}`}>
      <div className="rounded-full bg-red-100 p-3 text-red-600">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h3 className="font-semibold text-red-900">{title}</h3>
        <p className="text-sm text-red-600 max-w-sm">{message}</p>
      </div>
      {retry && (
        <button
          onClick={retry}
          className="inline-flex items-center justify-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
