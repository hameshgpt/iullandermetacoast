'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function SpendBatchDetailPage() {
    const params = useParams();
    const router = useRouter();
    const [batchData, setBatchData] = useState<any>(null);
    const [allocations, setAllocations] = useState<{ [key: string]: { agent_id: string, amount: string } }>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await fetch(`/api/admin/attribution/batches/${params.id}`);
                const { data } = await res.json();
                setBatchData(data);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
        if (params.id) load();
    }, [params.id]);

    const handleAllocate = async (e: any) => {
        e.preventDefault();
        const payload = Object.keys(allocations).map(rowId => ({
            spend_row_id: rowId,
            agent_id: allocations[rowId].agent_id,
            allocated_amount: Number(allocations[rowId].amount),
            allocation_basis: 'MANUAL',
            notes: 'Manual UI Allocation'
        })).filter(a => a.allocated_amount > 0 && a.agent_id);

        if (payload.length === 0) return alert('No valid allocations to submit.');

        try {
            const res = await fetch(`/api/admin/attribution/batches/${params.id}/allocate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ allocations: payload })
            });
            const data = await res.json();
            if (data.ok) {
                alert('Allocation successful!');
                window.location.reload();
            } else {
                alert('Allocation failed: ' + data.error);
            }
        } catch (e) {
            console.error(e);
            alert('Error submitting allocation');
        }
    };

    if (loading) return <div className="p-8">Loading Batch...</div>;
    if (!batchData) return <div className="p-8">Batch not found</div>;

    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    return (
        <div className="p-8 max-w-[1600px] mx-auto space-y-8">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold tracking-tight">Batch Details: {batchData.batch.batch_name}</h1>
                <button onClick={() => router.back()} className="px-4 py-2 border border-slate-700 rounded hover:bg-slate-800/40">Back</button>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <div className="p-6 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                    <h3 className="text-sm font-medium text-slate-400">Raw Total</h3>
                    <p className="text-2xl font-bold">{formatter.format(batchData.batch.raw_total_spend)}</p>
                </div>
                <div className="p-6 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                    <h3 className="text-sm font-medium text-slate-400">Allocated</h3>
                    <p className="text-2xl font-bold text-emerald-400">{formatter.format(batchData.batch.allocated_total_spend)}</p>
                </div>
                <div className="p-6 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                    <h3 className="text-sm font-medium text-slate-400">Unallocated</h3>
                    <p className="text-2xl font-bold text-rose-400">{formatter.format(batchData.batch.unallocated_total_spend)}</p>
                </div>
            </div>

            <form onSubmit={handleAllocate} className="border border-slate-800 rounded-2xl bg-slate-900 shadow-xl overflow-hidden">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                    <h2 className="text-lg font-semibold">Spend Rows</h2>
                    <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Submit Allocations</button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-950/60 border-b border-slate-800">
                            <tr>
                                <th className="p-4 text-left font-medium">Date</th>
                                <th className="p-4 text-left font-medium">Campaign</th>
                                <th className="p-4 text-left font-medium">Total Spend</th>
                                <th className="p-4 text-left font-medium">Available</th>
                                <th className="p-4 text-left font-medium">Allocate Agent UUID</th>
                                <th className="p-4 text-left font-medium">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {batchData.rows.map((row: any) => {
                                const allocated = batchData.allocations.filter((a: any) => a.spend_row_id === row.id).reduce((sum: number, a: any) => sum + Number(a.allocated_amount), 0);
                                const available = Number(row.spend_amount) - allocated;
                                
                                return (
                                    <tr key={row.id} className="border-b border-slate-800">
                                        <td className="p-4">{new Date(row.spend_date).toLocaleDateString()}</td>
                                        <td className="p-4">{row.campaign_name || row.source_campaign_id}</td>
                                        <td className="p-4">{formatter.format(row.spend_amount)}</td>
                                        <td className="p-4 font-bold text-rose-400">{formatter.format(available)}</td>
                                        <td className="p-4">
                                            {available > 0 ? (
                                                <input 
                                                    type="text" 
                                                    placeholder="Agent UUID..."
                                                    className="bg-slate-800 border border-slate-700 text-slate-200 placeholder-slate-500 p-2 rounded w-full"
                                                    value={allocations[row.id]?.agent_id || ''}
                                                    onChange={e => setAllocations({...allocations, [row.id]: { ...allocations[row.id], agent_id: e.target.value }})}
                                                />
                                            ) : <span className="text-slate-500">Fully Allocated</span>}
                                        </td>
                                        <td className="p-4">
                                            {available > 0 && (
                                                <input 
                                                    type="number" 
                                                    step="0.01"
                                                    placeholder="Amount..."
                                                    className="bg-slate-800 border border-slate-700 text-slate-200 placeholder-slate-500 p-2 rounded w-32"
                                                    value={allocations[row.id]?.amount || ''}
                                                    onChange={e => setAllocations({...allocations, [row.id]: { ...allocations[row.id], amount: e.target.value }})}
                                                />
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </form>
        </div>
    );
}
