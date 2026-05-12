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
            <h1 className="text-2xl font-bold mb-4">Job Queue Console</h1>
            
            <div className="grid grid-cols-6 gap-4 mb-6">
                <div className="bg-white p-4 border rounded shadow-sm">
                    <div className="text-sm text-gray-500">PENDING</div>
                    <div className="text-2xl font-bold">{aggregations['PENDING'] || 0}</div>
                </div>
                <div className="bg-white p-4 border rounded shadow-sm">
                    <div className="text-sm text-gray-500">RUNNING</div>
                    <div className="text-2xl font-bold">{aggregations['RUNNING'] || 0}</div>
                </div>
                <div className="bg-red-50 p-4 border border-red-200 rounded shadow-sm">
                    <div className="text-sm text-red-500">FAILED</div>
                    <div className="text-2xl font-bold text-red-700">{aggregations['FAILED'] || 0}</div>
                </div>
                <div className="bg-gray-800 p-4 border rounded shadow-sm text-white">
                    <div className="text-sm text-gray-400">DEAD LETTER</div>
                    <div className="text-2xl font-bold">{aggregations['DEAD_LETTER'] || 0}</div>
                </div>
                <div className="bg-yellow-50 p-4 border border-yellow-200 rounded shadow-sm">
                    <div className="text-sm text-yellow-700">RETRY HEAVY</div>
                    <div className="text-2xl font-bold text-yellow-800">{aggregations['RETRY_HEAVY'] || 0}</div>
                </div>
                <div className="bg-indigo-50 p-4 border border-indigo-200 rounded shadow-sm">
                    <div className="text-sm text-indigo-700">MAX WAIT (SEC)</div>
                    <div className="text-2xl font-bold text-indigo-800">{Math.round(aggregations['OLDEST_PENDING_AGE_SEC'] || 0)}</div>
                </div>
            </div>

            <div className="mb-4 flex items-center gap-4">
                <div>
                    <label className="text-sm font-medium mr-2">Filter by Type:</label>
                    <select 
                        value={filterType} 
                        onChange={e => setFilterType(e.target.value)}
                        className="border rounded px-3 py-1.5 text-sm"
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
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <label htmlFor="retryHeavy" className="text-sm font-medium text-gray-700">
                        Retry-Heavy Only (≥2 attempts)
                    </label>
                </div>
            </div>

            <div className="bg-white rounded border shadow-sm overflow-hidden mb-8">
                <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium text-gray-700">Job ID</th>
                            <th className="px-4 py-3 font-medium text-gray-700">Type</th>
                            <th className="px-4 py-3 font-medium text-gray-700">Status</th>
                            <th className="px-4 py-3 font-medium text-gray-700">Attempts</th>
                            <th className="px-4 py-3 font-medium text-gray-700">Next Attempt</th>
                            <th className="px-4 py-3 font-medium text-gray-700">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {loading && jobs.length === 0 ? (
                            <tr><td colSpan={6} className="p-4 text-center">Loading natively...</td></tr>
                        ) : jobs.map((j) => (
                            <tr key={j.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => fetchJobDetails(j.id)}>
                                <td className="px-4 py-3 font-mono text-xs">{j.id.split('-')[0]}</td>
                                <td className="px-4 py-3 font-medium">{j.job_type}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 text-xs rounded-full ${
                                        j.status === 'SUCCEEDED' ? 'bg-green-100 text-green-800' :
                                        j.status === 'FAILED' ? 'bg-red-100 text-red-800' :
                                        j.status === 'DEAD_LETTER' ? 'bg-gray-800 text-white' :
                                        j.status === 'RUNNING' ? 'bg-blue-100 text-blue-800' :
                                        'bg-gray-100 text-gray-800'
                                    }`}>
                                        {j.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-gray-500">{j.attempts} / {j.max_attempts}</td>
                                <td className="px-4 py-3 text-xs text-gray-500">{new Date(j.next_attempt_at).toLocaleString()}</td>
                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                    {(j.status === 'FAILED' || j.status === 'DEAD_LETTER') && (
                                        <button 
                                            onClick={() => handleRetry(j.id)}
                                            className="text-indigo-600 hover:text-indigo-900 text-xs font-medium mr-3"
                                        >
                                            Retry
                                        </button>
                                    )}
                                    {['PENDING', 'FAILED', 'DEAD_LETTER'].includes(j.status) && (
                                        <button 
                                            onClick={() => handleCancel(j.id)}
                                            className="text-red-600 hover:text-red-900 text-xs font-medium"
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
                    <div className="bg-white w-[600px] h-full overflow-y-auto p-6 shadow-xl border-l">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold">Job Details</h2>
                            <button onClick={() => setSelectedJob(null)} className="text-gray-500 hover:text-black">Close</button>
                        </div>
                        {detailsLoading ? (
                            <p>Loading details...</p>
                        ) : (
                            <div className="space-y-6">
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div><span className="text-gray-500 block">ID</span> <span className="font-mono">{selectedJob.id}</span></div>
                                    <div><span className="text-gray-500 block">Type</span> {selectedJob.job_type}</div>
                                    <div><span className="text-gray-500 block">Status</span> <span className="font-bold">{selectedJob.status}</span></div>
                                    <div><span className="text-gray-500 block">Attempts</span> {selectedJob.attempts} / {selectedJob.max_attempts}</div>
                                    <div><span className="text-gray-500 block">Created At</span> {new Date(selectedJob.created_at).toLocaleString()}</div>
                                    <div><span className="text-gray-500 block">Finished At</span> {selectedJob.finished_at ? new Date(selectedJob.finished_at).toLocaleString() : 'N/A'}</div>
                                    <div><span className="text-gray-500 block">Locked At</span> {selectedJob.locked_at ? new Date(selectedJob.locked_at).toLocaleString() : 'N/A'}</div>
                                    <div><span className="text-gray-500 block">Locked By</span> {selectedJob.locked_by || 'N/A'}</div>
                                    <div className="col-span-2"><span className="text-gray-500 block">Idempotency Key</span> <span className="font-mono break-all">{selectedJob.idempotency_key || 'N/A'}</span></div>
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
                                    <div className="bg-red-50 text-red-800 p-3 rounded border border-red-200 text-sm font-mono overflow-auto max-h-40">
                                        <div className="font-bold mb-1">Last Error:</div>
                                        {selectedJob.last_error}
                                    </div>
                                )}

                                <div>
                                    <h3 className="font-bold text-gray-700 mb-2">Payload</h3>
                                    <pre className="bg-gray-100 p-3 rounded text-xs overflow-auto max-h-60">
                                        {JSON.stringify(selectedJob.payload, null, 2)}
                                    </pre>
                                </div>

                                {selectedJob.result_payload && (
                                    <div>
                                        <h3 className="font-bold text-gray-700 mb-2">Result Payload</h3>
                                        <pre className="bg-gray-100 p-3 rounded text-xs overflow-auto max-h-60">
                                            {JSON.stringify(selectedJob.result_payload, null, 2)}
                                        </pre>
                                    </div>
                                )}

                                {selectedJob.history && selectedJob.history.length > 0 && (
                                    <div>
                                        <h3 className="font-bold text-gray-700 mb-2">Attempt History</h3>
                                        <div className="space-y-2">
                                            {selectedJob.history.map((h: any) => (
                                                <div key={h.id} className="text-xs border p-2 rounded">
                                                    <div><span className="font-semibold text-gray-500">Attempt {h.attempt_number}</span> - {h.status}</div>
                                                    <div>Started: {new Date(h.started_at).toLocaleString()}</div>
                                                    {h.error_message && <div className="text-red-500 mt-1 font-mono truncate">{h.error_message}</div>}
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
