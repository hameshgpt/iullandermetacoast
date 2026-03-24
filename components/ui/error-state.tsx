import * as React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  resolution?: string;
  retry?: () => void;
  className?: string;
}

export function ErrorState({ title = 'System Interface Interrupted', message, resolution, retry, className = '' }: ErrorStateProps) {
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

  return (
    <div className={`p-6 flex flex-col items-center justify-center text-center space-y-5 rounded-xl border border-red-200/60 bg-white shadow-sm max-w-lg mx-auto ${className}`}>
      <div className="rounded-full bg-red-50 p-4 text-red-600 border border-red-100 shadow-sm relative">
        <AlertCircle className="h-7 w-7" />
        <div className="absolute inset-0 rounded-full animate-ping bg-red-100 opacity-20" />
      </div>
      
      <div className="space-y-2 w-full">
        <h3 className="font-bold text-lg text-slate-900">{title}</h3>
        <p className="text-sm font-medium text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100 font-mono">
            {displayMessage}
        </p>
      </div>

      <div className="w-full pt-4 border-t border-slate-100 flex flex-col items-center gap-4">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-widest max-w-[250px] leading-relaxed">
            {displayResolution}
        </div>
        
        {retry && (
            <button
            onClick={retry}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-700 transition-colors shadow-sm w-full sm:w-auto transform duration-200 hover:shadow-md active:scale-[0.98]"
            >
            <RefreshCw className="h-4 w-4" />
            Retry Operations
            </button>
        )}
      </div>
    </div>
  );
}
