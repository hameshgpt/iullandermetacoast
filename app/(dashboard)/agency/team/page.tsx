'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { exportToCsv } from '@/lib/utils/export';

export default function AgencyTeamPage() {
    const [team, setTeam] = useState<any[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const limit = 50;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    useEffect(() => {
        fetchTeam();
    }, [page, search]);

    async function fetchTeam() {
        setLoading(true);
        try {
            const res = await fetch(`/api/agency/team?limit=${limit}&offset=${page * limit}&search=${encodeURIComponent(search)}`);
            if (!res.ok) throw new Error('Failed to fetch team');
            const data = await res.json();
            setTeam(data.data?.team || []);
            setTotalCount(data.data?.total_count || 0);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleAction(userId: string, action: string) {
        if (!confirm(`Are you sure you want to perform action: ${action}?`)) return;
        
        setActionLoading(userId);
        try {
            const res = await fetch(`/api/agency/team/${userId}/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Action failed');
            
            alert(data.message);
            fetchTeam();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(null);
        }
    }

    const handleExport = () => {
        exportToCsv('agency_team.csv', team);
    };

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title="My Agency Team"
                subtitle="Manage your agency roster, view team members, and handle basic account actions."
            />

            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-4">
                <input 
                    type="text" 
                    placeholder="Search by name or email..." 
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                    className="w-full sm:w-1/3 px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand-navy"
                />
                <button 
                    onClick={handleExport}
                    className="w-full sm:w-auto px-4 py-2 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-md shadow-sm hover:bg-slate-50 transition-colors"
                >
                    Export to CSV
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading team...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Agent Name</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Email</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Reports To</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {team.map(member => (
                                <tr key={member.id} className="hover:bg-slate-50/50">
                                    <td className="px-6 py-4 font-medium text-slate-800">
                                        {member.first_name} {member.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">{member.email}</td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center rounded-md bg-brand-neutral/10 px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-500/10">
                                            {member.membership_role}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {member.manager_first_name ? `${member.manager_first_name} ${member.manager_last_name}` : 'N/A'}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${member.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-red-50 text-red-700 ring-red-600/20'}`}>
                                            {member.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-3">
                                        <button 
                                            onClick={() => handleAction(member.id, member.status === 'ACTIVE' ? 'DISABLE' : 'ENABLE')}
                                            disabled={actionLoading === member.id}
                                            className={`text-[12px] font-medium hover:underline ${member.status === 'ACTIVE' ? 'text-red-600' : 'text-emerald-600'}`}
                                        >
                                            {member.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                                        </button>
                                        <button 
                                            onClick={() => handleAction(member.id, 'RESET_PASSWORD')}
                                            disabled={actionLoading === member.id}
                                            className="text-[12px] font-medium text-brand-navy hover:underline"
                                        >
                                            Reset PW
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {team.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No team members found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {totalCount > limit && (
                <div className="flex items-center justify-between text-sm text-slate-500 mt-4">
                    <div>
                        Showing {page * limit + 1} to {Math.min((page + 1) * limit, totalCount)} of {totalCount} members
                    </div>
                    <div className="flex gap-2">
                        <button 
                            disabled={page === 0} 
                            onClick={() => setPage(page - 1)}
                            className="px-3 py-1 border rounded disabled:opacity-50 hover:bg-slate-50"
                        >
                            Previous
                        </button>
                        <button 
                            disabled={(page + 1) * limit >= totalCount} 
                            onClick={() => setPage(page + 1)}
                            className="px-3 py-1 border rounded disabled:opacity-50 hover:bg-slate-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
