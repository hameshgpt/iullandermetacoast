import { BookAlertsPanel } from '@/components/book/BookAlertsPanel';
import { BookIntelligenceAlertsService } from '@/lib/services/book-intelligence-alerts.service';
import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';
import { BookFreshnessIndicator } from '@/components/book/BookFreshnessIndicator';
import { ForceGenerateButton } from '@/components/book/ForceGenerateButton';
import { format, formatDistanceToNow } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function BookDiagnosticsPage() {
    const user = await requireUser();
    if (user.role !== 'ADMIN' && user.role !== 'OPS') return <div>Forbidden</div>;

    const [health, runs, alerts] = await Promise.all([
        BookValueIntelligenceService.getSnapshotHealth('GLOBAL'),
        BookValueIntelligenceService.getSnapshotRunsHistory(),
        BookIntelligenceAlertsService.getAlertsForUser(user as any, 'GLOBAL')
    ]);

    const successfulRuns = runs.filter(r => r.status === 'SUCCESS');
    const failedRuns = runs.filter(r => r.status === 'FAILED');

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-100">Book Engine Diagnostics</h1>
                    <p className="text-sm text-slate-400">Internal Audit &amp; Operational Health</p>
                </div>
                <ForceGenerateButton />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <h2 className="text-sm font-medium text-slate-100 mb-2">Current State</h2>
                    <BookFreshnessIndicator health={health} />
                    <div className="mt-4">
                        <BookAlertsPanel initialAlerts={alerts} userRole={user.role as string} defaultScope="GLOBAL" />
                    </div>
                </div>
                
                <div className="bg-slate-900 p-4 rounded-2xl shadow-xl border border-slate-800">
                    <h2 className="text-sm font-medium text-slate-100 mb-4">Pipeline Metrics</h2>
                    <div className="space-y-2 text-sm text-slate-400">
                        <div className="flex justify-between">
                            <span>Cron Schedule:</span>
                            <span className="font-medium text-slate-100">30 8 * * * (EST/EDT)</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Last Success:</span>
                            <span className="font-medium text-slate-100">
                                {successfulRuns[0]?.completed_at ? formatDistanceToNow(new Date(successfulRuns[0].completed_at), { addSuffix: true }) : 'Never'}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span>Last Failure:</span>
                            <span className="font-medium text-slate-100">
                                {failedRuns[0]?.completed_at ? formatDistanceToNow(new Date(failedRuns[0].completed_at), { addSuffix: true }) : 'None recorded'}
                            </span>
                        </div>
                        {failedRuns[0] && (
                            <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded">
                                Error: {failedRuns[0].error_message || failedRuns[0].error_code}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800">
                <div className="px-6 py-4 border-b border-slate-800">
                    <h3 className="text-base font-medium text-slate-100">Run History</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-800">
                        <thead>
                            <tr>
                                <th className="px-6 py-3 bg-slate-950/60 text-left text-xs font-medium text-slate-400 uppercase">Started At</th>
                                <th className="px-6 py-3 bg-slate-950/60 text-left text-xs font-medium text-slate-400 uppercase">Snapshot Date</th>
                                <th className="px-6 py-3 bg-slate-950/60 text-left text-xs font-medium text-slate-400 uppercase">Trigger</th>
                                <th className="px-6 py-3 bg-slate-950/60 text-left text-xs font-medium text-slate-400 uppercase">Duration (ms)</th>
                                <th className="px-6 py-3 bg-slate-950/60 text-left text-xs font-medium text-slate-400 uppercase">Status</th>
                                <th className="px-6 py-3 bg-slate-950/60 text-right text-xs font-medium text-slate-400 uppercase">Row Counts (Val/Coh/Conc)</th>
                            </tr>
                        </thead>
                        <tbody className="bg-slate-900 divide-y divide-slate-800">
                            {runs.map((run) => (
                                <tr key={run.id} className="hover:bg-slate-800/40 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">
                                        {format(new Date(run.started_at), 'MMM d, h:mm:ss a')}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{run.snapshot_date}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{run.triggered_by}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{run.duration_ms || '-'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                            run.status === 'SUCCESS' ? 'bg-green-500/10 text-green-400' :
                                            run.status === 'FAILED' ? 'bg-red-500/10 text-red-400' :
                                            run.status === 'RUNNING' ? 'bg-blue-500/10 text-blue-400' :
                                            'bg-yellow-500/10 text-yellow-400'
                                        }`}>
                                            {run.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">
                                        {run.value_rows} / {run.cohort_rows} / {run.concentration_rows}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
