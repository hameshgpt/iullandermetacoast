"use client";

import React, { useState, useEffect } from 'react';

export default function AdminTasksPage() {
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchTasks();
    }, []);

    async function fetchTasks() {
        setLoading(true);
        try {
            const res = await fetch('/api/tasks?scope=all');
            const data = await res.json();
            if (data.ok) setTasks(data.data);
        } catch (e: any) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }

    async function handleScan() {
        if (!confirm('Run SLA scanner globally?')) return;
        try {
            const res = await fetch('/api/admin/tasks/scan', { method: 'POST' });
            const data = await res.json();
            if (data.ok) {
                alert(`Scan complete! Created: \${data.data.createdCount}, Escalated: \${data.data.escalatedCount}, Marked Overdue: \${data.data.overdueCount}`);
                fetchTasks();
            }
        } catch (e: any) {
            alert(e.message);
        }
    }

    async function updateStatus(id: string, status: string) {
        try {
            await fetch(`/api/tasks/\${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'UPDATE_STATUS', status })
            });
            fetchTasks();
        } catch (e: any) {
            alert(e.message);
        }
    }

    if (loading) return <div className="p-8">Loading tasks...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Global Operations Tasks</h1>
                    <p className="text-sm text-slate-500 mt-1">Cross-organization SLA tracking and accountability.</p>
                </div>
                <button onClick={handleScan} className="bg-brand-navy text-white px-4 py-2 rounded-md hover:bg-slate-800 transition-colors">
                    Run SLA Scanner
                </button>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Priority</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type / Title</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Org / Assignee</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {tasks.map(t => (
                            <tr key={t.id}>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium \${
                                        t.priority === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                                        t.priority === 'HIGH' ? 'bg-orange-100 text-orange-800' :
                                        t.priority === 'MEDIUM' ? 'bg-blue-100 text-blue-800' :
                                        'bg-slate-100 text-slate-800'
                                    }`}>
                                        {t.priority}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="text-sm font-medium text-slate-900">{t.title}</div>
                                    <div className="text-xs text-slate-500">{t.task_type} • {t.source}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-slate-900">{t.org_name}</div>
                                    <div className="text-xs text-slate-500">{t.first_name ? `\${t.first_name} \${t.last_name}` : `Unassigned (\${t.assigned_role_hint || 'Any'})`}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium \${
                                        t.status === 'OVERDUE' ? 'bg-red-100 text-red-800' :
                                        t.status === 'ESCALATED' ? 'bg-purple-100 text-purple-800' :
                                        t.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' :
                                        t.status === 'DISMISSED' ? 'bg-slate-100 text-slate-800' :
                                        'bg-blue-100 text-blue-800'
                                    }`}>
                                        {t.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                                    {t.status !== 'COMPLETED' && t.status !== 'DISMISSED' && (
                                        <>
                                            <button onClick={() => updateStatus(t.id, 'COMPLETED')} className="text-emerald-600 hover:text-emerald-900">Complete</button>
                                            <button onClick={() => updateStatus(t.id, 'DISMISSED')} className="text-slate-500 hover:text-slate-700">Dismiss</button>
                                        </>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {tasks.length === 0 && (
                            <tr><td colSpan={5} className="px-6 py-4 text-center text-sm text-slate-500">No tasks found.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
