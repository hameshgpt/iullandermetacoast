import * as React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ className = '', size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
    const sizeMap = {
        sm: 'h-4 w-4',
        md: 'h-8 w-8',
        lg: 'h-12 w-12',
        xl: 'h-16 w-16'
    };
    return (
        <div className={`flex items-center justify-center ${className}`} data-testid="loading-spinner">
            <Loader2 className={`animate-spin text-emerald-500 ${sizeMap[size]}`} />
        </div>
    );
}

export function FullPageLoader() {
    return (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm z-50" data-testid="full-page-loader">
            <LoadingSpinner size="lg" />
        </div>
    );
}
