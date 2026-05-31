'use client';
import { useState } from 'react';

export function RunRepairActionDrawer({ exception, onClose, onRefresh }: { exception: any, onClose: () => void, onRefresh: () => void }) {
    const [note, setNote] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleRepair = async (repairType: string) => {
        if (!note.trim()) {
            setError('A descriptive note is required to execute a repair.');
            return;
        }
        setLoading(true);
        try {
            const res = await fetch('/api/admin/ops/exceptions/repair', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    target_entity_type: exception.target_entity_type,
                    target_entity_id: exception.target_entity_id,
                    repair_type: repairType,
                    note
                })
            });
            const data = await res.json();
            if (data.ok) {
                onRefresh();
                onClose();
            } else {
                setError(data.error || 'Failed to execute repair');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-y-0 right-0 w-96 bg-slate-900 shadow-2xl border-l border-slate-800 flex flex-col z-50">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/60">
                <h3 className="font-semibold text-slate-100">Execute Repair Action</h3>
                <button onClick={onClose} className="text-slate-500 hover:text-slate-300">×</button>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
                <div className="p-3 bg-red-950/40 text-red-300 rounded border border-red-900/50 text-sm">
                    <strong>{exception.reason_code}</strong>
                    <p className="mt-1">{exception.reason_label}</p>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Target Entity</label>
                    <div className="text-xs text-slate-400 font-mono bg-slate-800 p-2 rounded border border-slate-700">
                        {exception.target_entity_type} / {exception.target_entity_id}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Operator Note (Required)</label>
                    <textarea 
                        className="w-full bg-slate-800 border border-slate-700 rounded-md p-2 text-sm text-slate-200 placeholder-slate-500" 
                        rows={3} 
                        placeholder="Explain why this repair is being executed..."
                        value={note}
                        onChange={e => setNote(e.target.value)}
                    />
                    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Available Actions</label>
                    <div className="space-y-2">
                        {exception.recommended_repair_types.map((rt: string) => (
                            <button 
                                key={rt}
                                onClick={() => handleRepair(rt)}
                                disabled={loading}
                                className="w-full text-left p-3 text-sm font-medium bg-slate-900 border border-slate-800 rounded-md shadow-xl hover:border-slate-700 hover:bg-slate-800/40 transition text-slate-200"
                            >
                                Execute {rt.replace(/_/g, ' ')}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}