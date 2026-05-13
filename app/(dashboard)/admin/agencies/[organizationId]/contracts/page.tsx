'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus } from 'lucide-react';
import Link from 'next/link';

export default function AgencyContractsAdminPage({ params }: { params: { organizationId: string } }) {
    const [contracts, setContracts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showForm, setShowForm] = useState(false);

    // Form state
    const [carrierId, setCarrierId] = useState('');
    const [productType, setProductType] = useState('ALL');
    const [topContract, setTopContract] = useState('');
    const [agencyRetention, setAgencyRetention] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [submitting, setSubmitting] = useState(false);

    // Using hardcoded carriers for admin UI for simplicity, in a real app this would be fetched from /api/admin/carriers
    const activeCarriers = [
        { id: '2c5a2c28-9844-482a-a9e9-123456789012', name: 'Americo' },
        { id: '3c5a2c28-9844-482a-a9e9-123456789013', name: 'Mutual of Omaha' },
        { id: '4c5a2c28-9844-482a-a9e9-123456789014', name: 'Aetna' }
    ];

    useEffect(() => {
        fetchContracts();
    }, [params.organizationId]);

    async function fetchContracts() {
        try {
            const res = await fetch(`/api/admin/agencies/${params.organizationId}/contracts`);
            if (!res.ok) throw new Error('Failed to fetch contracts');
            const data = await res.json();
            setContracts(data.contracts || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (submitting) return;
        setSubmitting(true);
        setError('');

        try {
            const res = await fetch(`/api/admin/agencies/${params.organizationId}/contracts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    carrier_id: carrierId,
                    product_type: productType,
                    top_contract_percent: parseFloat(topContract),
                    allowed_agency_retention_percent: agencyRetention ? parseFloat(agencyRetention) : null,
                    effective_start_date: startDate
                })
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error?.message || 'Failed to save contract');
            }
            setShowForm(false);
            fetchContracts();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDeactivate(id: string) {
        if (!confirm('Are you sure you want to deactivate this contract?')) return;
        try {
            const res = await fetch(`/api/admin/agencies/${params.organizationId}/contracts`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, is_active: false, effective_end_date: new Date().toISOString().split('T')[0] })
            });
            if (!res.ok) throw new Error('Failed to deactivate');
            fetchContracts();
        } catch (err: any) {
            alert(err.message);
        }
    }

    if (loading) return <div className="p-8 text-slate-400">Loading contracts...</div>;

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title="Meta Coast Agency Contracts"
                subtitle="Manage upstream maximum payout caps for this agency."
                actions={
                    <button 
                        onClick={() => setShowForm(!showForm)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-brand-navy/90 transition-colors"
                    >
                        {showForm ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> New Contract</>}
                    </button>
                }
            />

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            {showForm && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8">
                    <h3 className="text-lg font-medium text-slate-800 mb-6">Configure Agency Contract</h3>
                    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-2xl">
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Carrier</label>
                            <select required value={carrierId} onChange={e => setCarrierId(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="">-- Select Carrier --</option>
                                {activeCarriers.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Product Category</label>
                            <select value={productType} onChange={e => setProductType(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="ALL">ALL (Default)</option>
                                <option value="FINAL_EXPENSE">Final Expense</option>
                                <option value="TERM">Term Life</option>
                                <option value="WHOLE_LIFE">Whole Life</option>
                                <option value="IUL">Indexed Universal Life</option>
                            </select>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Top Contract %</label>
                            <input required type="number" step="0.01" value={topContract} onChange={e => setTopContract(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 110.00" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Allowed Agency Retention % (Optional)</label>
                            <input type="number" step="0.01" value={agencyRetention} onChange={e => setAgencyRetention(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 10.00" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Effective Start Date</label>
                            <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                        </div>
                        
                        <div className="col-span-2 mt-2">
                            <button type="submit" disabled={submitting} className="px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy">
                                {submitting ? 'Saving...' : 'Save Contract'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div>
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier / Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Top Contract</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Agency Retention</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Effective Dates</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {contracts.map(c => (
                                <tr key={c.id} className={`hover:bg-slate-50/50 ${!c.is_active && 'opacity-60'}`}>
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-slate-800">{c.carrier_name}</div>
                                        <div className="text-[12px] text-slate-500">{c.product_type}</div>
                                    </td>
                                    <td className="px-6 py-4 text-right font-mono font-medium text-slate-800">
                                        {parseFloat(c.top_contract_percent).toFixed(2)}%
                                    </td>
                                    <td className="px-6 py-4 text-right font-mono text-slate-600">
                                        {c.allowed_agency_retention_percent ? `${parseFloat(c.allowed_agency_retention_percent).toFixed(2)}%` : '-'}
                                    </td>
                                    <td className="px-6 py-4 text-[12px] text-slate-500">
                                        {new Date(c.effective_start_date).toLocaleDateString()} 
                                        {' → '} 
                                        {c.effective_end_date ? new Date(c.effective_end_date).toLocaleDateString() : 'Active'}
                                    </td>
                                    <td className="px-6 py-4">
                                        {c.is_active 
                                            ? <span className="bg-emerald-50 text-emerald-700 px-2 py-1 rounded text-xs font-medium border border-emerald-200">Active</span>
                                            : <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-medium border border-slate-200">Inactive</span>
                                        }
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {c.is_active && (
                                            <button 
                                                onClick={() => handleDeactivate(c.id)}
                                                className="text-[13px] font-medium text-red-600 hover:underline"
                                            >
                                                Deactivate
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {contracts.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No contracts configured.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
