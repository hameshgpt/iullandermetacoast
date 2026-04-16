import * as React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  resolution?: string;
  retry?: () => void;
  className?: string;
  compact?: boolean;
}

export function ErrorState({ title = 'System Interface Interrupted', message, resolution, retry, className = '', compact = false }: ErrorStateProps) {
  // Log the raw boundary exception heavily natively for DevOps tracking
  React.useEffect(() => {
     console.error(`[Production Boundary Intercepted]: ${title} -> ${message}`);
  }, [title, message]);

  // Identify internal raw exceptions dynamically securely
  const isTechnicalError = message.includes('function') || message.includes('JSON') || message.includes('fetch') || message.includes('Unexpected') || message.length > 80;
  
  const displayMessage = isTechnicalError 
    ? "System encountered a minor visual interruption. Please refresh."
    : message;

  // Try to parse friendly resolutions from common NextAuth or DB error strings natively
  const defaultResolution = isTechnicalError 
    ? 'If this persists, please contact support.'
    : message.includes('Unauthorized') 
    ? 'Your session may have expired. Please sign in again.'
    : 'If this issue persists, please contact operations support.';

  const displayResolution = resolution || defaultResolution;

  if (compact) {
    return (
      <div className={`flex items-center justify-between gap-3 p-3 text-sm text-red-700 bg-red-50 border border-red-100 rounded-md ${className}`}>
        <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="font-semibold">{displayMessage}</span>
        </div>
        {retry && (
          <button onClick={retry} className="shrink-0 inline-flex items-center text-xs underline hover:text-red-900 font-bold transition-colors">
            <RefreshCw className="h-3 w-3 mr-1" /> Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`p-6 flex flex-col items-center justify-center text-center space-y-4 rounded-2xl border border-rose-200 border-dashed bg-transparent sys-tbl-shell max-w-md mx-auto ${className}`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-rose-600 border border-rose-200 shadow-sm">
        <AlertCircle className="h-5 w-5" />
      </div>
      
      <div className="space-y-1.5 w-full">
        <h3 className="font-bold text-[15px] text-slate-900">{title}</h3>
        <p className="text-[11px] font-semibold text-rose-800 leading-relaxed bg-rose-100/50 p-3 rounded border border-rose-100 font-mono">
            {displayMessage}
        </p>
      </div>

      <div className="w-full pt-4 border-t border-rose-100 flex flex-col items-center gap-4">
        <div className="text-[12px] font-medium text-slate-500 tracking-wide leading-relaxed">
            {displayResolution}
        </div>
        
        {retry && (
            <button
            onClick={retry}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-[13px] font-medium text-slate-600 bg-transparent border border-slate-200 hover:border-slate-300 hover:text-slate-900 transition-colors rounded-xl w-full sm:w-auto"
            >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Operations
            </button>
        )}
      </div>
    </div>
  );
}
