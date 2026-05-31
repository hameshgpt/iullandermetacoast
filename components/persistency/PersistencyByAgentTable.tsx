'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencyByAgentTable({ scope = 'admin' }: { scope?: 'admin' | 'agency' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(`/api/${scope}/persistency/agents${query ? '?' + query : ''}`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-slate-900 border rounded-xl overflow-hidden shadow-xl mb-6">
            <div className="px-4 py-3 border-b bg-slate-800"><h3 className="font-semibold text-slate-100">Persistency by Agent</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-900 text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Agent Name</th>
                        <th className="px-4 py-3 font-medium">Issued Policies</th>
                        <th className="px-4 py-3 font-medium">Active In-Force</th>
                        <th className="px-4 py-3 font-medium text-rose-600">Early Lapses</th>
                        <th className="px-4 py-3 font-medium">Reinstated</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-medium text-slate-100">{row.dimension_name || 'Unknown'}</td>
                            <td className="px-4 py-3">{row.issued_count}</td>
                            <td className="px-4 py-3">{row.active_count}</td>
                            <td className="px-4 py-3 text-rose-600">{row.early_lapse_count}</td>
                            <td className="px-4 py-3">{row.reinstatement_count}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
