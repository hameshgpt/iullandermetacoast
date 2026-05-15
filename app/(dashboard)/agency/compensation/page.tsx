'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { exportToCsv } from '@/lib/utils/export';
import { Plus } from 'lucide-react';

export default function AgencyCompensationPage() {
    const [rules, setRules] = useState<any[]>([]);
    const [team, setTeam] = useState<any[]>([]);
    const [orgId, setOrgId] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [showCreate, setShowCreate] = useState(false);
    const [targetUserId, setTargetUserId] = useState('');
    const [carrierId, setCarrierId] = useState('');
    const [productType, setProductType] = useState('FINAL_EXPENSE');
    const [payoutRole, setPayoutRole] = useState('AGENT');
    const [assignmentType, setAssignmentType] = useState('INTERNAL_PAYOUT');
    const [payoutPercent, setPayoutPercent] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [submitting, setSubmitting] = useState(false);
    const [createError, setCreateError] = useState('');
    const [createSuccess, setCreateSuccess] = useState('');

    const [carrierProductName, setCarrierProductName] = useState('');
    const [availableContracts, setAvailableContracts] = useState<any[]>([]);

    const uniqueCarriers = Array.from(new Set(availableContracts.map(c => JSON.stringify({id: c.carrier_id, name: c.carrier_name})))).map((s: any) => JSON.parse(s));
    const availableProducts = availableContracts.filter(c => c.carrier_id === carrierId);

    useEffect(() => {
        fetchData();
    }, []);

    async function fetchData() {
        setLoading(true);
        try {
            const [compRes, teamRes] = await Promise.all([
                fetch('/api/agency/compensation'),
                fetch('/api/agency/team?limit=1000&offset=0')
            ]);
            
            if (!compRes.ok) throw new Error('Failed to fetch comp rules');
            if (!teamRes.ok) throw new Error('Failed to fetch team');
            
            const compData = await compRes.json();
            const teamData = await teamRes.json();
            
            setRules(compData.data?.rules || []);
            setOrgId(compData.data?.organization_id || '');
            setAvailableContracts(compData.data?.contracts || []);
            setTeam(teamData.data?.team || []);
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
        setCreateError('');
        setCreateSuccess('');

        try {
            if (!orgId) throw new Error('Organization ID not found');

            const res = await fetch(`/api/admin/agencies/${orgId}/users/${targetUserId}/comp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    carrier_id: carrierId || null,
                    carrier_product_name: carrierProductName || null,
                    product_type: productType,
                    payout_role: payoutRole,
                    contract_assignment_type: assignmentType,
                    payout_percent: parseFloat(payoutPercent),
                    effective_start_date: startDate,
                    phase53_run_id: 'ui_proof_run'
                })
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error?.message || 'Failed to save compensation rule');
            }
            
            setCreateSuccess('Compensation rule saved successfully!');
            fetchData();
            // Reset fields
            setPayoutPercent('');
        } catch (err: any) {
            setCreateError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    const handleExport = () => {
        exportToCsv('agency_comp_rules.csv', rules);
    };

    return (
        <div className="w-full relative space-y-6" data-testid="agency-comp-page">
            <EntityHeader 
                title="Agency Compensation Rules"
                subtitle="View and manage the active compensation rules configured for your team members."
                actions={
                    <button 
                        onClick={() => setShowCreate(!showCreate)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-brand-navy/90 transition-colors"
                    >
                        {showCreate ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> Set Compensation</>}
                    </button>
                }
            />

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8" data-testid="set-comp-form">
                    <h3 className="text-lg font-medium text-slate-800 mb-2">Set User Compensation</h3>
                    <p className="text-sm text-slate-500 mb-6">User comp is enforced against the agency’s Max Agency Comp % for the exact carrier/product selected.</p>
                    {createError && <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm" data-testid="comp-error">{createError}</div>}
                    {createSuccess && <div className="mb-4 p-4 bg-emerald-50 text-emerald-700 rounded-md border border-emerald-100 text-sm" data-testid="comp-success">{createSuccess}</div>}
                    
                    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-2xl">
                        <div className="col-span-2">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Target User</label>
                            <select id="targetUserId" required value={targetUserId} onChange={e => setTargetUserId(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="">-- Select Team Member --</option>
                                {team.map(m => (
                                    <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.membership_role})</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Carrier</label>
                            <select required value={carrierId} onChange={e => {
                                setCarrierId(e.target.value);
                                setCarrierProductName('');
                                setProductType('');
                            }} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="">-- Select Carrier --</option>
                                {uniqueCarriers.map((c: any) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Carrier Product</label>
                            <select required value={carrierProductName} onChange={e => {
                                setCarrierProductName(e.target.value);
                                const match = availableProducts.find(p => p.carrier_product_name === e.target.value);
                                if (match) setProductType(match.product_type);
                            }} className="w-full border rounded-lg p-2.5 text-[14px]" disabled={!carrierId}>
                                <option value="">-- Select Product --</option>
                                {Array.from(new Set(availableProducts.map(p => p.carrier_product_name))).map((name: any) => (
                                    <option key={name} value={name}>{name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Coverage Family</label>
                            <input required readOnly value={productType} className="w-full border bg-slate-50 rounded-lg p-2.5 text-[14px]" placeholder="Auto-populated" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Payout %</label>
                            <input required type="number" step="0.01" value={payoutPercent} onChange={e => setPayoutPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 80.00" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Effective Date</label>
                            <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                        </div>
                        <div className="col-span-2 mt-2">
                            <button type="submit" disabled={submitting || !targetUserId} className="px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy disabled:opacity-50">
                                {submitting ? 'Saving...' : 'Set Compensation'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="flex justify-between items-center mb-4 mt-6">
                <button 
                    onClick={handleExport}
                    className="px-4 py-2 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-md shadow-sm hover:bg-slate-50 transition-colors"
                >
                    Export to CSV
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading rules...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Agent Name</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Coverage Family</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Payout %</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Effective Date</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rules.map(rule => (
                                <tr key={rule.id} className="hover:bg-slate-50/50">
                                    <td className="px-6 py-4 font-medium text-slate-800">
                                        {rule.first_name} {rule.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {rule.carrier_name || 'All Carriers'}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {rule.carrier_product_name || 'All Products'}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">{rule.product_type}</td>
                                    <td className="px-6 py-4 text-right font-mono font-medium text-brand-navy">
                                        {parseFloat(rule.payout_percent).toFixed(2)}%
                                    </td>
                                    <td className="px-6 py-4 text-slate-500 text-[13px]">
                                        {new Date(rule.effective_start_date).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4">
                                        {(!rule.effective_end_date || new Date(rule.effective_end_date) > new Date()) ? (
                                            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                                                Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-600/20">
                                                Expired
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {rules.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">No compensation rules configured.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
