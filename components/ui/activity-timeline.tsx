import * as React from 'react';
import { Activity } from 'lucide-react';

export interface TimelineLog {
    id: string;
    action: string;
    details?: string;
    actor_name?: string;
    created_at: string;
    event_type?: string;
}

interface ActivityTimelineProps {
    logs: TimelineLog[];
}

export function ActivityTimeline({ logs }: ActivityTimelineProps) {
    if (!logs?.length) {
        return <div className="text-sm text-slate-500 italic py-4">No activity logged.</div>;
    }

    return (
        <div className="flow-root">
            <ul role="list" className="-mb-8">
                {logs.map((log, logIdx) => {
                    const isLast = logIdx === logs.length - 1;
                    const date = new Date(log.created_at);
                    return (
                        <li key={log.id}>
                            <div className="relative pb-8">
                                {!isLast ? (
                                    <span className="absolute left-4 top-4 -ml-px h-full w-0.5 bg-slate-200" aria-hidden="true" />
                                ) : null}
                                <div className="relative flex space-x-3">
                                    <div>
                                        <span className={`h-8 w-8 rounded-full flex items-center justify-center ring-8 ring-white border ${
                                            log.event_type === 'SYSTEM_AUTOMATION' || log.event_type === 'CANDIDATE_OVERDUE' || log.event_type === 'SLA_BREACHED'
                                                ? 'bg-rose-100 border-rose-200' 
                                                : log.event_type === 'ADMIN_OVERRIDE'
                                                    ? 'bg-purple-100 border-purple-200'
                                                    : log.event_type === 'SLA_RESOLVED'
                                                        ? 'bg-emerald-100 border-emerald-200'
                                                        : 'bg-slate-100 border-slate-200'
                                        }`}>
                                            <Activity className={`h-4 w-4 ${
                                                log.event_type === 'SYSTEM_AUTOMATION' || log.event_type === 'CANDIDATE_OVERDUE' || log.event_type === 'SLA_BREACHED'
                                                    ? 'text-rose-600'
                                                    : log.event_type === 'ADMIN_OVERRIDE'
                                                        ? 'text-purple-600'
                                                        : log.event_type === 'SLA_RESOLVED'
                                                            ? 'text-emerald-600'
                                                            : 'text-slate-500'
                                            }`} aria-hidden="true" />
                                        </span>
                                    </div>
                                    <div className="flex min-w-0 flex-1 justify-between space-x-4 pt-1.5">
                                        <div>
                                            <p className="text-sm text-slate-900">
                                                <span className="font-semibold">{log.action}</span>
                                                {log.actor_name ? (
                                                     <span className="text-slate-500 font-normal"> by {log.actor_name}</span>
                                                ) : (
                                                    <span className="text-rose-500 font-semibold text-xs ml-2 tracking-wide uppercase px-1.5 py-0.5 rounded-sm bg-rose-50 border border-rose-100">System Automation</span>
                                                )}
                                            </p>
                                            {log.details && (
                                                <p className="mt-1 text-sm text-slate-500 leading-relaxed font-mono text-[13px]">{log.details}</p>
                                            )}
                                        </div>
                                        <div className="whitespace-nowrap text-right text-xs text-slate-500 font-mono">
                                            {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
