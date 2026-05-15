'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus, Download } from 'lucide-react';
import Link from 'next/link';

export default function AgencyContractsAdminPage({ params }: { params: { organizationId: string } }) {
    const [contracts, setContracts] = useState<any[]>([]);
    const [isAdmin, setIsAdmin] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [orgType, setOrgType] = useState('DOWNLINE_AGENCY');
    
    // Grid Options
    const [gridRows, setGridRows] = useState<any[]>([]);
    
    // Bulk Apply State
    const [bulkLevel, setBulkLevel] = useState('120');
    const [applyingBulk, setApplyingBulk] = useState(false);

    // Manual Form State
    const [carrierId, setCarrierId] = useState('');
    const [carrierProductName, setCarrierProductName] = useState('');
    const [productType, setProductType] = useState('');
    const [maxAgencyComp, setMaxAgencyComp] = useState('');
    const [fflContractLevel, setFflContractLevel] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [agencyRetention, setAgencyRetention] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const fflLevels = [145, 140, 135, 130, 125, 120, 115, 110, 105, 100, 95, 90, 85, 80, 75, 70, 65];

    useEffect(() => {
        fetchOrg();
        fetchContracts();
        fetchGrid();
    }, [params.organizationId]);

    async function fetchOrg() {
        try {
            const res = await fetch(`/api/admin/agencies`);
            const data = await res.json();
            if (data.ok) {
                const ag = data.agencies.find((a: any) => a.id === params.organizationId);
                if (ag) setOrgType(ag.org_type);
            }
        } catch (e) {}
    }

    async function fetchContracts() {
        try {
            const res = await fetch(`/api/admin/agencies/${params.organizationId}/contracts`);
            if (!res.ok) throw new Error('Failed to fetch contracts');
            const data = await res.json();
            setContracts(data.contracts || []);
            setIsAdmin(data.isAdmin);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function fetchGrid() {
        try {
            const res = await fetch('/api/admin/compensation/grid');
            if (res.ok) {
                const data = await res.json();
                setGridRows(data.grid || []);
            }
        } catch (e) {
            console.error(e);
        }
    }

    async function handleBulkApply() {
        if (!confirm(`Are you sure you want to apply Contract Level ${bulkLevel} to this agency? This will overwrite standard values.`)) return;
        setApplyingBulk(true);
        setError('');
        try {
            const res = await fetch(`/api/admin/agencies/${params.organizationId}/contracts/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ffl_contract_level: parseFloat(bulkLevel) })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to bulk apply grid');
            alert(`Successfully applied grid. Created: ${data.stats.created}, Updated: ${data.stats.updated}, Skipped: ${data.stats.skipped}`);
            fetchContracts();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setApplyingBulk(false);
        }
    }

    async function handleManualSubmit(e: React.FormEvent) {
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
                    carrier_product_name: carrierProductName,
                    product_type: productType,
                    max_agency_comp_percent: parseFloat(maxAgencyComp),
                    ffl_contract_level: fflContractLevel ? parseFloat(fflContractLevel) : null,
                    allowed_agency_retention_percent: agencyRetention ? parseFloat(agencyRetention) : null,
                    effective_start_date: startDate
                })
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error?.message || 'Failed to save exception');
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

    const uniqueCarriers = Array.from(new Set(gridRows.filter(r => r.carrier_id).map(r => JSON.stringify({id: r.carrier_id, name: r.carrier_name})))).map((s: any) => JSON.parse(s));
    const availableProducts = gridRows.filter(r => r.carrier_id === carrierId);

    if (loading) return <div className="p-8 text-slate-400">Loading contracts...</div>;

    return (
        <div className="w-full relative space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-slate-800">
                    {orgType === 'MASTER_AGENCY' ? 'House Available Comp Schedule' : 'Agency Comp Schedule'}
                </h2>
                
                {isAdmin && (
                    <div className="flex flex-col items-end gap-2">
                        <div className="text-[12px] text-slate-500 max-w-[300px] text-right">
                            {orgType === 'MASTER_AGENCY' 
                                ? "Select the house contract level. The system will apply the corresponding carrier/product max comp rows for direct agent caps."
                                : "Select the agency’s contract level. The system will apply the corresponding carrier/product max comp rows from the master compensation grid."}
                        </div>
                        <div className="flex space-x-4 items-center">
                            <div className="flex bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
                                <select 
                                    value={bulkLevel} 
                                    onChange={e => setBulkLevel(e.target.value)}
                                className="px-3 py-2 text-sm bg-transparent border-none outline-none focus:ring-0 text-slate-700 font-medium"
                            >
                                {fflLevels.map(lvl => (
                                    <option key={lvl} value={lvl}>Level {lvl}</option>
                                ))}
                            </select>
                            <button 
                                onClick={handleBulkApply}
                                disabled={applyingBulk}
                                className="px-4 py-2 bg-brand-navy text-white text-sm font-medium hover:bg-brand-navy/90 transition-colors disabled:opacity-50"
                            >
                                {applyingBulk ? 'Applying...' : orgType === 'MASTER_AGENCY' ? 'Apply Master Available Comp Grid' : 'Apply Master Comp Grid'}
                            </button>
                        </div>

                        <button 
                            onClick={() => setShowForm(!showForm)}
                            className="inline-flex items-center justify-center rounded-md bg-white border border-slate-300 px-4 py-2 text-[13px] font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
                        >
                            {showForm ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> Manual Exception</>}
                        </button>
                    </div>
                </div>
                )}
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            {isAdmin && showForm && (
                <div className="bg-white rounded-2xl border border-brand-accent/20 border-solid overflow-hidden p-8 shadow-sm">
                    <h3 className="text-lg font-medium text-slate-800 mb-6">Add Manual Exception</h3>
                    <form onSubmit={handleManualSubmit} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-3xl">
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
                                if (match) setProductType(match.coverage_family);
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
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Max Agency Comp %</label>
                            <input required type="number" step="0.01" value={maxAgencyComp} onChange={e => setMaxAgencyComp(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 115.00" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Contract Level (Reference)</label>
                            <input type="number" step="0.01" value={fflContractLevel} onChange={e => setFflContractLevel(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 120" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Effective Start Date</label>
                            <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                        </div>
                        
                        <div className="col-span-2 pt-2 border-t mt-2">
                            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="text-brand-accent text-sm font-medium hover:underline">
                                {showAdvanced ? '- Hide Advanced Settings' : '+ Show Advanced Settings'}
                            </button>
                        </div>

                        {showAdvanced && (
                            <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Allowed Agency Retention %</label>
                                <input type="number" step="0.01" value={agencyRetention} onChange={e => setAgencyRetention(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 10.00" />
                                <p className="text-[11px] text-slate-400 mt-1">Optional internal holdback. Leave blank unless intentionally configured by Master Admin.</p>
                            </div>
                        )}
                        
                        <div className="col-span-2 mt-4">
                            <button type="submit" disabled={submitting} className="px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy hover:bg-brand-navy/90 transition-colors shadow-sm">
                                {submitting ? 'Saving...' : 'Save Manual Exception'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div>
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-500 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-4 whitespace-nowrap">Carrier</th>
                                <th className="px-6 py-4 whitespace-nowrap">Carrier Product</th>
                                <th className="px-6 py-4 whitespace-nowrap">Coverage Family</th>
                                {isAdmin && <th className="px-6 py-4 whitespace-nowrap text-right">Contract Level</th>}
                                <th className="px-6 py-4 whitespace-nowrap text-right">Max Agency Comp %</th>
                                <th className="px-6 py-4 whitespace-nowrap">Effective Date</th>
                                {isAdmin && <th className="px-6 py-4 whitespace-nowrap text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {contracts.map(c => (
                                <tr key={c.id} className={`hover:bg-slate-50/50 transition-colors ${!c.is_active && 'opacity-50 grayscale'}`}>
                                    <td className="px-6 py-4 font-medium text-slate-800">
                                        {c.carrier_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-700 font-medium flex items-center">
                                        {c.carrier_product_name || 'All Products'}
                                        {c.is_manual_override && (
                                            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-bold tracking-wider">OVERRIDE</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-slate-600">
                                        {c.product_type}
                                    </td>
                                    {isAdmin && <td className="px-6 py-4 text-right font-mono text-slate-500">{c.ffl_contract_level || '-'}</td>}
                                    <td className="px-6 py-4 text-right font-mono font-medium text-brand-navy">
                                        {parseFloat(c.top_contract_percent).toFixed(2)}%
                                    </td>
                                    <td className="px-6 py-4 text-[13px] text-slate-500">
                                        {new Date(c.effective_start_date).toLocaleDateString()}
                                    </td>
                                    {isAdmin && (
                                        <td className="px-6 py-4 text-right">
                                            {c.is_active && (
                                                <button 
                                                    onClick={() => handleDeactivate(c.id)}
                                                    className="text-[13px] font-medium text-red-600 hover:text-red-700 transition-colors"
                                                >
                                                    Deactivate
                                                </button>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                            {contracts.length === 0 && (
                                <tr>
                                    <td colSpan={isAdmin ? 7 : 6} className="px-6 py-12 text-center text-slate-500 bg-slate-50/50">
                                        {orgType === 'MASTER_AGENCY' ? 'No house comp schedule configured. ' : 'No agency comp schedule configured. '}
                                        {isAdmin && "Select a Contract Level and click 'Apply Master Comp Grid' to get started."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
