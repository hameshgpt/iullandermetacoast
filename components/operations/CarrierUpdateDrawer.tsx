'use client';
import { useState, useEffect } from 'react';

export default function CarrierUpdateDrawer({ isOpen, onClose, applicationId, onSaved }: { isOpen: boolean, onClose: () => void, applicationId?: string, onSaved: () => void }) {
    const [sourceType, setSourceType] = useState('PORTAL');
    const [normalizedEventType, setNormalizedEventType] = useState('STATUS_CHANGE');
    const [summary, setSummary] = useState('');
    const [details, setDetails] = useState('');
    const [loading, setLoading] = useState(false);
    const [appId, setAppId] = useState(applicationId || '');

    useEffect(() => {
        if (applicationId) setAppId(applicationId);
    }, [applicationId]);

    if (!isOpen) return null;

    const handleSubmit = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/operations/carrier-updates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    applicationId: appId,
                    sourceType,
                    normalizedEventType,
                    summary,
                    details
                })
            });
            if (res.ok) {
                onSaved();
                onClose();
            } else {
                const err = await res.json();
                alert(err.error?.message || 'Failed to create update');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex justify-end z-50">
            <div className="bg-slate-900 w-[500px] h-full overflow-y-auto p-6 shadow-xl border-l">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold">New Carrier Update</h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-black">Close</button>
                </div>

                <div className="space-y-4">
                    {!applicationId && (
                        <div>
                            <label className="block text-sm font-medium mb-1">Application ID</label>
                            <input 
                                value={appId} onChange={e => setAppId(e.target.value)} 
                                className="w-full border rounded p-2 text-sm"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium mb-1">Source Type</label>
                        <select value={sourceType} onChange={e => setSourceType(e.target.value)} className="w-full border rounded p-2 text-sm">
                            {['PORTAL', 'EMAIL', 'PHONE', 'PDF', 'INTERNAL_NOTE', 'OTHER'].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Event Type</label>
                        <select value={normalizedEventType} onChange={e => setNormalizedEventType(e.target.value)} className="w-full border rounded p-2 text-sm">
                            {['STATUS_CHANGE', 'REQUIREMENT_ADDED', 'REQUIREMENT_RECEIVED', 'REQUIREMENT_WAIVED', 'POLICY_ISSUED', 'POLICY_PLACED', 'NOTE_ADDED', 'OTHER'].map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Summary (Required)</label>
                        <input value={summary} onChange={e => setSummary(e.target.value)} className="w-full border rounded p-2 text-sm" placeholder="e.g. APS requested from Dr. Smith" />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Details</label>
                        <textarea value={details} onChange={e => setDetails(e.target.value)} className="w-full border rounded p-2 text-sm h-32" />
                    </div>

                    <button onClick={handleSubmit} disabled={loading || !summary || !appId} className="w-full bg-indigo-600 text-white rounded p-2 hover:bg-indigo-700 disabled:opacity-50">
                        {loading ? 'Saving...' : 'Save Update'}
                    </button>
                </div>
            </div>
        </div>
    );
}
