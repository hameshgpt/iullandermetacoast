'use client';
import { useEffect, useState } from 'react';

const SUPPORTED_JOB_TYPES = [
    'SEND_NOTIFICATION',
    'SEND_EMAIL',
    'RUN_DIGEST',
    'GENERATE_COMMUNICATION_DRAFT'
];

export default function JobsConsole() {
    const [jobs, setJobs] = useState<any[]>([]);
    const [aggregations, setAggregations] = useState<any>({});
    const [loading, setLoading] = useState(true);
    const [filterType, setFilterType] = useState<string>('');
    const [selectedJob, setSelectedJob] = useState<any>(null);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const [filterRetryHeavy, setFilterRetryHeavy] = useState(false);

    const fetchJobs = async () => {
        setLoading(true);
        try {
            let url = '/api/admin/jobs?limit=100';
            if (filterType) url += `&job_type=${filterType}`;
            if (filterRetryHeavy) url += `&retry_heavy=true`;
            
            const res = await fetch(url);
            const { ok, data, meta } = await res.json();
            if (ok) {
                setJobs(data);
                setAggregations(meta?.aggregations || {});
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchJobs();
        const int = setInterval(fetchJobs, 10000);
        return () => clearInterval(int);
    }, [filterType, filterRetryHeavy]);

    const handleRetry = async (id: string) => {
        if (!confirm('Are you sure you want to manually retry this job?')) return;
        await fetch(`/api/admin/jobs/${id}/retry`, { method: 'POST' });
        fetchJobs();
        if (selectedJob && selectedJob.id === id) {
            fetchJobDetails(id);
        }
    };

    const handleCancel = async (id: string) => {
        if (!confirm('Are you sure you want to cancel this job?')) return;
        await fetch(`/api/admin/jobs/${id}/cancel`, { method: 'POST' });
        fetchJobs();
        if (selectedJob && selectedJob.id === id) {
            fetchJobDetails(id);
        }
    };

    const fetchJobDetails = async (id: string) => {
        setDetailsLoading(true);
        try {
            const res = await fetch(`/api/admin/jobs/${id}`);
            const { ok, data } = await res.json();
            if (ok) setSelectedJob(data);
        } catch (e) {
            console.error(e);
        } finally {
            setDetailsLoading(false);
        }
    };

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4 text-slate-100">Job Queue Console</h1>
            
            <div className="grid grid-cols-6 gap-4 mb-6">
                <div className="bg-slate-900 p-4 border border-slate-800 rounded-2xl shadow-xl">
                    <div className="text-sm text-slate-400">PENDING</div>
                    <div className="text-2xl font-bold text-slate-100">{aggregations['PENDING'] || 0}</div>
                </div>
                <div className="bg-slate-900 p-4 border border-slate-800 rounded-2xl shadow-xl">
                    <div className="text-sm text-slate-400">RUNNING</div>
                    <div className="text-2xl font-bold text-slate-100">{aggregations['RUNNING'] || 0}</div>
                </div>
                <div className="bg-red-500/10 p-4 border border-red-500/20 rounded-2xl shadow-xl">
                    <div className="text-sm text-red-400">FAILED</div>
                    <div className="text-2xl font-bold text-red-400">{aggregations['FAILED'] || 0}</div>
                </div>
                <div className="bg-gray-800 p-4 border border-slate-800 rounded-2xl shadow-xl text-white">
                    <div className="text-sm text-slate-500">DEAD LETTER</div>
                    <div className="text-2xl font-bold">{aggregations['DEAD_LETTER'] || 0}</div>
                </div>
                <div className="bg-yellow-500/10 p-4 border border-yellow-500/20 rounded-2xl shadow-xl">
                    <div className="text-sm text-yellow-400">RETRY HEAVY</div>
                    <div className="text-2xl font-bold text-yellow-400">{aggregations['RETRY_HEAVY'] || 0}</div>
                </div>
                <div className="bg-indigo-500/10 p-4 border border-indigo-500/20 rounded-2xl shadow-xl">
                    <div className="text-sm text-indigo-400">MAX WAIT (SEC)</div>
                    <div className="text-2xl font-bold text-indigo-400">{Math.round(aggregations['OLDEST_PENDING_AGE_SEC'] || 0)}</div>
                </div>
            </div>

            <div className="mb-4 flex items-center gap-4">
                <div>
                    <label className="text-sm font-medium mr-2 text-slate-300">Filter by Type:</label>
                    <select 
                        value={filterType} 
                        onChange={e => setFilterType(e.target.value)}
                        className="border border-slate-700 rounded px-3 py-1.5 text-sm bg-slate-800 text-slate-200"
                    >
                        <option value="">All Types</option>
                        {SUPPORTED_JOB_TYPES.map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <input 
                        type="checkbox" 
                        id="retryHeavy" 
                        checked={filterRetryHeavy}
                        onChange={e => setFilterRetryHeavy(e.target.checked)}
                        className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                    />
                    <label htmlFor="retryHeavy" className="text-sm font-medium text-slate-300">
                        Retry-Heavy Only (≥2 attempts)
                    </label>
                </div>
            </div>

            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden mb-8">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/60 border-b border-slate-800">
                        <tr>
                            <th className="px-4 py-3 font-medium text-slate-300">Job ID</th>
                            <th className="px-4 py-3 font-medium text-slate-300">Type</th>
                            <th className="px-4 py-3 font-medium text-slate-300">Status</th>
                            <th className="px-4 py-3 font-medium text-slate-300">Attempts</th>
                            <th className="px-4 py-3 font-medium text-slate-300">Next Attempt</th>
                            <th className="px-4 py-3 font-medium text-slate-300">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {loading && jobs.length === 0 ? (
                            <tr><td colSpan={6} className="p-4 text-center text-slate-400">Loading natively...</td></tr>
                        ) : jobs.map((j) => (
                            <tr key={j.id} className="hover:bg-slate-800/40 cursor-pointer" onClick={() => fetchJobDetails(j.id)}>
                                <td className="px-4 py-3 font-mono text-xs text-slate-300">{j.id.split('-')[0]}</td>
                                <td className="px-4 py-3 font-medium text-slate-200">{j.job_type}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 text-xs rounded-full ${
                                        j.status === 'SUCCEEDED' ? 'bg-green-500/10 text-green-400' :
                                        j.status === 'FAILED' ? 'bg-red-500/10 text-red-400' :
                                        j.status === 'DEAD_LETTER' ? 'bg-gray-800 text-white' :
                                        j.status === 'RUNNING' ? 'bg-blue-500/10 text-blue-400' :
                                        'bg-slate-800 text-slate-200'
                                    }`}>
                                        {j.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-slate-400">{j.attempts} / {j.max_attempts}</td>
                                <td className="px-4 py-3 text-xs text-slate-400">{new Date(j.next_attempt_at).toLocaleString()}</td>
                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                    {(j.status === 'FAILED' || j.status === 'DEAD_LETTER') && (
                                        <button 
                                            onClick={() => handleRetry(j.id)}
                                            className="text-indigo-400 hover:text-indigo-300 text-xs font-medium mr-3"
                                        >
                                            Retry
                                        </button>
                                    )}
                                    {['PENDING', 'FAILED', 'DEAD_LETTER'].includes(j.status) && (
                                        <button 
                                            onClick={() => handleCancel(j.id)}
                                            className="text-red-400 hover:text-red-300 text-xs font-medium"
                                        >
                                            Cancel
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {selectedJob && (
                <div className="fixed inset-0 bg-black/50 flex justify-end z-50">
                    <div className="bg-slate-900 w-[600px] h-full overflow-y-auto p-6 shadow-xl border-l border-slate-800">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-slate-100">Job Details</h2>
                            <button onClick={() => setSelectedJob(null)} className="text-slate-400 hover:text-slate-100">Close</button>
                        </div>
                        {detailsLoading ? (
                            <p className="text-slate-400">Loading details...</p>
                        ) : (
                            <div className="space-y-6">
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div><span className="text-slate-400 block">ID</span> <span className="font-mono text-slate-200">{selectedJob.id}</span></div>
                                    <div><span className="text-slate-400 block">Type</span> <span className="text-slate-200">{selectedJob.job_type}</span></div>
                                    <div><span className="text-slate-400 block">Status</span> <span className="font-bold text-slate-200">{selectedJob.status}</span></div>
                                    <div><span className="text-slate-400 block">Attempts</span> <span className="text-slate-200">{selectedJob.attempts} / {selectedJob.max_attempts}</span></div>
                                    <div><span className="text-slate-400 block">Created At</span> <span className="text-slate-200">{new Date(selectedJob.created_at).toLocaleString()}</span></div>
                                    <div><span className="text-slate-400 block">Finished At</span> <span className="text-slate-200">{selectedJob.finished_at ? new Date(selectedJob.finished_at).toLocaleString() : 'N/A'}</span></div>
                                    <div><span className="text-slate-400 block">Locked At</span> <span className="text-slate-200">{selectedJob.locked_at ? new Date(selectedJob.locked_at).toLocaleString() : 'N/A'}</span></div>
                                    <div><span className="text-slate-400 block">Locked By</span> <span className="text-slate-200">{selectedJob.locked_by || 'N/A'}</span></div>
                                    <div className="col-span-2"><span className="text-slate-400 block">Idempotency Key</span> <span className="font-mono break-all text-slate-200">{selectedJob.idempotency_key || 'N/A'}</span></div>
                                </div>

                                <div className="flex gap-2 mt-4">
                                    {(selectedJob.status === 'FAILED' || selectedJob.status === 'DEAD_LETTER') && (
                                        <button 
                                            onClick={() => handleRetry(selectedJob.id)}
                                            className="bg-indigo-600 text-white px-4 py-2 rounded text-sm hover:bg-indigo-700"
                                        >
                                            Manually Retry Job
                                        </button>
                                    )}
                                    {['PENDING', 'FAILED', 'DEAD_LETTER'].includes(selectedJob.status) && (
                                        <button 
                                            onClick={() => handleCancel(selectedJob.id)}
                                            className="bg-red-600 text-white px-4 py-2 rounded text-sm hover:bg-red-700"
                                        >
                                            Cancel Job
                                        </button>
                                    )}
                                </div>

                                {selectedJob.last_error && (
                                    <div className="bg-red-500/10 text-red-400 p-3 rounded border border-red-500/20 text-sm font-mono overflow-auto max-h-40">
                                        <div className="font-bold mb-1">Last Error:</div>
                                        {selectedJob.last_error}
                                    </div>
                                )}

                                <div>
                                    <h3 className="font-bold text-slate-300 mb-2">Payload</h3>
                                    <pre className="bg-slate-800 p-3 rounded text-xs overflow-auto max-h-60 text-slate-200">
                                        {JSON.stringify(selectedJob.payload, null, 2)}
                                    </pre>
                                </div>

                                {selectedJob.result_payload && (
                                    <div>
                                        <h3 className="font-bold text-slate-300 mb-2">Result Payload</h3>
                                        <pre className="bg-slate-800 p-3 rounded text-xs overflow-auto max-h-60 text-slate-200">
                                            {JSON.stringify(selectedJob.result_payload, null, 2)}
                                        </pre>
                                    </div>
                                )}

                                {selectedJob.history && selectedJob.history.length > 0 && (
                                    <div>
                                        <h3 className="font-bold text-slate-300 mb-2">Attempt History</h3>
                                        <div className="space-y-2">
                                            {selectedJob.history.map((h: any) => (
                                                <div key={h.id} className="text-xs border border-slate-800 p-2 rounded">
                                                    <div><span className="font-semibold text-slate-400">Attempt {h.attempt_number}</span> - <span className="text-slate-200">{h.status}</span></div>
                                                    <div className="text-slate-300">Started: {new Date(h.started_at).toLocaleString()}</div>
                                                    {h.error_message && <div className="text-red-400 mt-1 font-mono truncate">{h.error_message}</div>}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
