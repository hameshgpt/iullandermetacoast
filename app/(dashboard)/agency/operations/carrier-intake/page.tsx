'use client';
import { useState, useEffect } from 'react';
import CarrierUpdateDrawer from '@/components/operations/CarrierUpdateDrawer';

export default function AgencyCarrierIntake() {
    const [events, setEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDrawerOpen, setDrawerOpen] = useState(false);

    const fetchEvents = async () => {
        setLoading(true);
        const res = await fetch('/api/operations/carrier-updates');
        if (res.ok) {
            const { data } = await res.json();
            setEvents(data);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchEvents();
    }, []);

    const applyEvent = async (id: string) => {
        if (!confirm('Apply this event to the case?')) return;
        await fetch(`/api/operations/carrier-updates/${id}/apply`, { method: 'POST' });
        fetchEvents();
    };

    const dismissEvent = async (id: string) => {
        if (!confirm('Dismiss this event?')) return;
        await fetch(`/api/operations/carrier-updates/${id}/dismiss`, { method: 'POST', body: JSON.stringify({ applyNote: 'Dismissed by Agency Admin' }) });
        fetchEvents();
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">Agency Carrier Intake Desk</h1>
                <button onClick={() => setDrawerOpen(true)} className="bg-indigo-600 text-white px-4 py-2 rounded shadow text-sm">
                    Log Carrier Update
                </button>
            </div>

            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/60 border-b border-slate-800">
                        <tr>
                            <th className="px-4 py-3 text-slate-300">App ID</th>
                            <th className="px-4 py-3 text-slate-300">Type</th>
                            <th className="px-4 py-3 text-slate-300">Summary</th>
                            <th className="px-4 py-3 text-slate-300">Status</th>
                            <th className="px-4 py-3 text-slate-300">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {events.map((ev) => (
                            <tr key={ev.id} className="hover:bg-slate-800/40">
                                <td className="px-4 py-3 font-mono text-xs">{ev.application_id.split('-')[0]}</td>
                                <td className="px-4 py-3">
                                    <div className="font-bold">{ev.normalized_event_type.replace(/_/g, ' ')}</div>
                                    <div className="text-xs text-slate-400">via {ev.source_type}</div>
                                </td>
                                <td className="px-4 py-3">{ev.summary}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 text-xs rounded-full ${
                                        ev.applied_state === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                                        ev.applied_state === 'APPLIED' ? 'bg-green-100 text-green-800' :
                                        'bg-slate-800 text-slate-200'
                                    }`}>
                                        {ev.applied_state}
                                    </span>
                                </td>
                                <td className="px-4 py-3 flex gap-2">
                                    {ev.applied_state === 'PENDING' && (
                                        <>
                                            <button onClick={() => applyEvent(ev.id)} className="text-indigo-600 font-medium text-xs hover:underline">Apply</button>
                                            <button onClick={() => dismissEvent(ev.id)} className="text-red-600 font-medium text-xs hover:underline">Dismiss</button>
                                        </>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {events.length === 0 && !loading && <tr><td colSpan={5} className="p-4 text-center">No intake events.</td></tr>}
                    </tbody>
                </table>
            </div>

            <CarrierUpdateDrawer 
                isOpen={isDrawerOpen} 
                onClose={() => setDrawerOpen(false)} 
                onSaved={fetchEvents} 
            />
        </div>
    );
}
