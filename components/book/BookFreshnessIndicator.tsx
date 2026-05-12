import React from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Loader2 } from 'lucide-react';

export function BookFreshnessIndicator({ health }: { health: any }) {
    if (!health) return null;
    
    const semanticState = health.semanticState || 'Warning';

    let bgColor = 'bg-yellow-50 border-yellow-200';
    let textColor = 'text-yellow-700';
    let dotColor = 'bg-yellow-500';

    if (semanticState === 'Healthy') {
        bgColor = 'bg-emerald-50 border-emerald-200';
        textColor = 'text-emerald-700';
        dotColor = 'bg-emerald-500';
    } else if (semanticState === 'Error') {
        bgColor = 'bg-red-50 border-red-200';
        textColor = 'text-red-700';
        dotColor = 'bg-red-500';
    } else if (semanticState === 'Generating') {
        bgColor = 'bg-blue-50 border-blue-200';
        textColor = 'text-blue-700';
        dotColor = 'bg-blue-500';
    }

    return (
        <div className={`flex items-center justify-between p-4 rounded-lg border ${bgColor}`}>
            <div>
                <div className="flex items-center space-x-2">
                    {semanticState === 'Generating' ? (
                        <Loader2 className={`h-4 w-4 animate-spin ${textColor}`} />
                    ) : (
                        <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`}></span>
                    )}
                    <h3 className={`text-sm font-medium ${textColor}`}>
                        {semanticState === 'Generating' ? 'Snapshot Generating...' : `${semanticState} Snapshot`}
                    </h3>
                </div>
                <div className="mt-1 text-sm text-gray-500 flex items-center space-x-4">
                    <span><strong>As Of:</strong> {health.latest_snapshot_date || 'None'}</span>
                    {health.latest_created_at && (
                        <span><strong>Generated:</strong> {formatDistanceToNow(new Date(health.latest_created_at), { addSuffix: true })}</span>
                    )}
                </div>
            </div>
            
            <div className="text-right text-xs text-gray-500">
                <p>Value Rows: {health.value_rows || 0}</p>
                <p>Cohort Rows: {health.cohort_rows || 0}</p>
                <p>Concentration Rows: {health.concentration_rows || 0}</p>
            </div>
        </div>
    );
}

