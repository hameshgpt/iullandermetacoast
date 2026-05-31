'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { exportToCsv } from '@/lib/utils/export';
import { Plus } from 'lucide-react';

export default function AgencyCompensationPage() {
    const [rules, setRules] = useState<any[]>([]);
    const [team, setTeam] = useState<any[]>([]);
    const [availableContracts, setAvailableContracts] = useState<any[]>([]);
    const [orgId, setOrgId] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [showCreate, setShowCreate] = useState(false);
    const [activeTab, setActiveTab] = useState<'BULK' | 'MANUAL'>('BULK');
    const [targetUserId, setTargetUserId] = useState('');
    
    // Manual Form State
    const [carrierId, setCarrierId] = useState('');
    const [carrierProductName, setCarrierProductName] = useState('');
    const [productType, setProductType] = useState('');
    
    // Bulk Form State
    const [assignmentType, setAssignmentType] = useState('INTERNAL_PAYOUT');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [submitting, setSubmitting] = useState(false);
    const [createError, setCreateError] = useState('');
    const [createSuccess, setCreateSuccess] = useState('');

    const [templates, setTemplates] = useState<any[]>([]);
    const [managerPersonalPercent, setManagerPersonalPercent] = useState('');
    const [managerOverridePercent, setManagerOverridePercent] = useState('');
    const [agentPersonalPercent, setAgentPersonalPercent] = useState('');
    const [selectedTemplateId, setSelectedTemplateId] = useState('');
    const [previewRules, setPreviewRules] = useState<any[]>([]);
    const [loadingPreview, setLoadingPreview] = useState(false);

    const targetUser = team.find(m => m.id === targetUserId);
    const isManager = targetUser?.membership_role === 'ORG_MANAGER' || targetUser?.membership_role === 'ORG_OWNER' || targetUser?.membership_role === 'ORG_ADMIN';
    const roleTypeFilter = isManager ? 'MANAGER' : 'AGENT';
    const availableTemplates = templates.filter(t => t.role_type === roleTypeFilter);

    const uniqueCarriers = Array.from(new Set(availableContracts.map(c => JSON.stringify({id: c.carrier_id, name: c.carrier_name})))).map((s: any) => JSON.parse(s));
    const availableProducts = availableContracts.filter(c => c.carrier_id === carrierId);

    const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

    // Calculate effective max agency comp across all products
    const agencyMaxCompOverlaps = Array.from(new Set(availableContracts.map(c => c.allowed_agency_retention_percent !== null ? (Number(c.top_contract_percent) - Number(c.allowed_agency_retention_percent)) : Number(c.top_contract_percent))));
    const lowestAgencyMaxComp = Math.min(...agencyMaxCompOverlaps);

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (activeTab === 'BULK' && targetUserId && selectedTemplateId) {
            fetchPreview();
        } else {
            setPreviewRules([]);
        }
    }, [activeTab, targetUserId, selectedTemplateId]);

    async function fetchData() {
        setLoading(true);
        try {
            const [compRes, teamRes, tmplRes] = await Promise.all([
                fetch('/api/agency/compensation'),
                fetch('/api/agency/team?limit=1000&offset=0'),
                fetch('/api/admin/comp-templates?scope=DOWNLINE_AGENCY')
            ]);
            
            if (!compRes.ok) throw new Error('Failed to fetch comp rules');
            if (!teamRes.ok) throw new Error('Failed to fetch team');
            
            const compData = await compRes.json();
            const teamData = await teamRes.json();
            const tmplData = await tmplRes.ok ? await tmplRes.json() : { templates: [] };
            
            setRules(compData.data?.rules || []);
            setOrgId(compData.data?.organization_id || '');
            setAvailableContracts(compData.data?.contracts || []);
            setTeam(teamData.data?.team || []);
            setTemplates(tmplData.templates || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function fetchPreview() {
        setLoadingPreview(true);
        setCreateError('');
        try {
            if (!selectedTemplateId) return;

            const res = await fetch(`/api/admin/agencies/${orgId}/users/${targetUserId}/comp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    template_id: selectedTemplateId,
                    contract_assignment_type: assignmentType,
                    effective_start_date: startDate,
                    mode: 'preview'
                })
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error?.message || 'Failed to fetch preview');
            }
            setPreviewRules(data.projected_rules || []);
        } catch (err: any) {
            setCreateError(err.message);
            setPreviewRules([]);
        } finally {
            setLoadingPreview(false);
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
            if (!targetUserId) throw new Error('Please select a team member first.');
            if (!selectedTemplateId) throw new Error('Please select a template');

            let payload: any = {
                template_id: selectedTemplateId,
                contract_assignment_type: assignmentType,
                effective_start_date: startDate,
                phase53_run_id: 'ui_proof_run'
            };

            if (activeTab === 'MANUAL') {
                if (!carrierId || !carrierProductName) {
                    throw new Error('Please fill out all manual override fields');
                }
                payload.carrier_id = carrierId;
                payload.carrier_product_name = carrierProductName;
                payload.product_type = productType;
                // template_id is still passed in MANUAL mode for Agency (they use templates, not custom %)
            }

            const res = await fetch(`/api/admin/agencies/${orgId}/users/${targetUserId}/comp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error?.message || 'Failed to save compensation rule');
            }
            
            setCreateSuccess(activeTab === 'BULK' ? 'Template applied across all active products successfully!' : 'Manual compensation rule applied successfully!');
            fetchData();
            if (activeTab === 'BULK') setSelectedTemplateId(''); setManagerPersonalPercent(''); setManagerOverridePercent(''); setAgentPersonalPercent('');
            setShowCreate(false);
        } catch (err: any) {
            setCreateError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    const handleExport = () => {
        exportToCsv('agency_comp_rules.csv', rules);
    };

    const groupedRules = rules.reduce((acc, rule) => {
        const timeKey = new Date(rule.created_at).getTime();
        const windowKey = Math.floor(timeKey / 5000);
        if (!acc[windowKey]) acc[windowKey] = [];
        acc[windowKey].push(rule);
        return acc;
    }, {});

    const enrichedRules = rules.map(rule => {
        const timeKey = new Date(rule.created_at).getTime();
        const windowKey = Math.floor(timeKey / 5000);
        const groupCount = groupedRules[windowKey]?.length || 1;
        
        const matchingContract = availableContracts.find(c => c.carrier_id === rule.carrier_id && c.carrier_product_name === rule.carrier_product_name && c.product_type === rule.product_type);
        const agencyMax = matchingContract ? (matchingContract.allowed_agency_retention_percent !== null ? (Number(matchingContract.top_contract_percent) - Number(matchingContract.allowed_agency_retention_percent)) : Number(matchingContract.top_contract_percent)) : null;
        
        return {
            ...rule,
            agency_max_comp: agencyMax,
            advance_months: matchingContract?.advance_months || 9,
            source: groupCount > 1 ? 'Template' : 'Manual Exception'
        };
    });

    return (
        <div className="w-full relative space-y-6" data-testid="agency-comp-page">
            <EntityHeader 
                title="Team Compensation"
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
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-medium text-slate-200">Assign Compensation</h3>
                        <div className="flex bg-slate-800 p-1 rounded-lg">
                            <button 
                                onClick={() => setActiveTab('BULK')}
                                className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${activeTab === 'BULK' ? 'bg-slate-900 shadow-sm text-brand-navy' : 'text-slate-400 hover:text-slate-300'}`}
                            >
                                Apply Template Across All Products
                            </button>
                            <button 
                                onClick={() => setActiveTab('MANUAL')}
                                className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${activeTab === 'MANUAL' ? 'bg-slate-900 shadow-sm text-brand-navy' : 'text-slate-400 hover:text-slate-300'}`}
                            >
                                Manual Product Exception
                            </button>
                        </div>
                    </div>
                    
                    {createError && <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm" data-testid="comp-error">{createError}</div>}
                    {createSuccess && <div className="mb-4 p-4 bg-emerald-50 text-emerald-700 rounded-md border border-emerald-100 text-sm" data-testid="comp-success">{createSuccess}</div>}
                    
                    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-4xl">
                        <div className="col-span-2">
                            <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Target User</label>
                            <select id="targetUserId" required value={targetUserId} onChange={e => {
                                setTargetUserId(e.target.value);
                                setSelectedTemplateId(''); setManagerPersonalPercent(''); setManagerOverridePercent(''); setAgentPersonalPercent('');
                            }} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="">-- Select Team Member --</option>
                                {team.map(m => (
                                    <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.membership_role})</option>
                                ))}
                            </select>
                        </div>

                        {targetUserId && activeTab === 'BULK' && (
                            <div className="col-span-2 space-y-5">
                                <div>
                                    <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Payout Template ({roleTypeFilter})</label>
                                    <select required value={selectedTemplateId} onChange={e => setSelectedTemplateId(e.target.value)} className="w-full sm:w-1/2 border rounded-lg p-2.5 text-[14px]">
                                        <option value="">-- Select Payout % --</option>
                                        {availableTemplates.map(t => {
                                            const pct = parseFloat(t.payout_percent);
                                            const isOverCap = lowestAgencyMaxComp !== Infinity && pct > lowestAgencyMaxComp;
                                            return (
                                                <option key={t.id} value={t.id} disabled={isOverCap}>
                                                    {t.label} {isOverCap ? '(Exceeds Cap)' : ''}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Applies To</label>
                                    <input readOnly value="All active approved agency products" className="w-full sm:w-1/2 border bg-slate-800 rounded-lg p-2.5 text-[14px] text-slate-400" />
                                </div>

                                <div className="grid grid-cols-2 gap-x-6">
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Effective Date</label>
                                        <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                    </div>
                                </div>

                                {previewRules.length > 0 && (
                                    <div className="mt-6">
                                        <h4 className="text-sm font-medium text-slate-200 mb-3">Bulk Preview</h4>
                                        <div className="bg-slate-900 rounded-lg border border-slate-800 overflow-hidden max-h-[300px] overflow-y-auto">
                                            <table className="w-full text-[12px] text-left align-middle border-collapse">
                                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium sticky top-0 z-10">
                                                    <tr>
                                                        <th className="px-4 py-2 whitespace-nowrap">Carrier</th>
                                                        <th className="px-4 py-2 whitespace-nowrap">Carrier Product</th>
                                                        <th className="px-4 py-2 whitespace-nowrap">Coverage Family</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Agency Max Comp %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Agent Personal %</th>
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Personal %</th>}
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Override %</th>}
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Total Used %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Remaining Spread %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Effective Date</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-800">
                                                    {previewRules.map((pr, idx) => (
                                                        <tr key={idx} className="hover:bg-slate-800/40">
                                                            <td className="px-4 py-2 text-slate-400">{pr.carrier_name}</td>
                                                            <td className="px-4 py-2 text-slate-400">{pr.carrier_product_name}</td>
                                                            <td className="px-4 py-2 text-slate-400">{pr.product_type}</td>
                                                            <td className="px-4 py-2 text-right font-medium text-slate-300">{pr.effectiveCap}%</td>
                                                            <td className="px-4 py-2 text-right font-medium text-brand-navy">{pr.final_payout_percent}%</td>
                                                            {isManager && (
                                                                <td className="px-4 py-2 text-right font-medium text-emerald-600">
                                                                    Requires assigned agent payout
                                                                </td>
                                                            )}
                                                            <td className="px-4 py-2 text-right text-slate-400">{new Date(pr.effective_start_date).toLocaleDateString()}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                                
                                <div className="mt-4 pt-4 border-t border-slate-800 flex items-center space-x-4">
                                    <button type="submit" disabled={submitting || !selectedTemplateId || loadingPreview} className="px-8 py-3 rounded-lg text-white font-bold tracking-wide text-[13px] bg-brand-navy disabled:opacity-50 transition-colors shadow-sm uppercase">
                                        {submitting ? 'Saving...' : 'Apply Template Across All Products'}
                                    </button>
                                    <button type="button" onClick={fetchPreview} disabled={loadingPreview || !selectedTemplateId} className="px-6 py-3 rounded-lg text-brand-navy font-bold tracking-wide text-[13px] bg-slate-900 border border-slate-800 hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm uppercase">
                                        {loadingPreview ? 'Loading...' : 'Preview Rules'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {targetUserId && activeTab === 'MANUAL' && (
                            <div className="col-span-2 space-y-5">
                                <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Carrier</label>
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
                                        <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Carrier Product</label>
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
                                        <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Coverage Family</label>
                                        <input required readOnly value={productType} className="w-full border bg-slate-800 rounded-lg p-2.5 text-[14px]" placeholder="Auto-populated" />
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Payout Template ({roleTypeFilter})</label>
                                        <select required value={selectedTemplateId} onChange={e => setSelectedTemplateId(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                            <option value="">-- Select Payout % --</option>
                                            {availableTemplates.map(t => {
                                                const selectedContract = availableContracts.find(c => c.carrier_id === carrierId && c.carrier_product_name === carrierProductName);
                                                const agencyMaxComp = selectedContract ? (selectedContract.allowed_agency_retention_percent !== null ? (Number(selectedContract.top_contract_percent) - Number(selectedContract.allowed_agency_retention_percent)) : Number(selectedContract.top_contract_percent)) : null;
                                                const pct = parseFloat(t.payout_percent);
                                                const isOverCap = agencyMaxComp !== null && pct > agencyMaxComp;
                                                return (
                                                    <option key={t.id} value={t.id} disabled={isOverCap}>
                                                        {t.label} {isOverCap ? '(Exceeds Cap)' : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Effective Date</label>
                                        <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                    </div>
                                </div>
                                <div className="mt-4 pt-4 border-t border-slate-800">
                                    <button type="submit" disabled={submitting || !carrierProductName || !selectedTemplateId} className="px-8 py-3 rounded-lg text-white font-bold tracking-wide text-[13px] bg-brand-navy disabled:opacity-50 transition-colors shadow-sm uppercase">
                                        {submitting ? 'Saving...' : 'Apply Exception Override'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </form>
                </div>
            )}

            <div className="mt-8 mb-6">
                <h3 className="text-lg font-medium text-slate-200 mb-2">Agency Comp Schedule</h3>
                <p className="text-sm text-slate-400 mb-4">This is your agency&apos;s maximum allowed compensation per carrier/product as defined by the Master Admin.</p>
                <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Coverage Family</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Max Agency Comp %</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {availableContracts.map(contract => (
                                <tr key={contract.id} className="hover:bg-slate-800/40">
                                    <td className="px-6 py-4 text-slate-400">{contract.carrier_name}</td>
                                    <td className="px-6 py-4 text-slate-400">{contract.carrier_product_name}</td>
                                    <td className="px-6 py-4 text-slate-400">{contract.product_type}</td>
                                    <td className="px-6 py-4 text-right font-mono font-medium text-brand-navy">
                                        {parseFloat(contract.max_agency_comp_percent).toFixed(2)}%
                                    </td>
                                </tr>
                            ))}
                            {availableContracts.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="px-6 py-8 text-center text-slate-500">No agency compensation schedule available.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="flex justify-between items-center mb-4 mt-8">
                <button 
                    onClick={handleExport}
                    className="px-4 py-2 text-sm font-medium bg-slate-900 border border-slate-800 text-slate-300 rounded-md shadow-sm hover:bg-slate-800 transition-colors"
                >
                    Export to CSV
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-800">
                    <h3 className="text-[15px] font-medium text-slate-200">Current Payouts {targetUserId && team.find(m => m.id === targetUserId) ? `for ${team.find(m => m.id === targetUserId)?.first_name} ${team.find(m => m.id === targetUserId)?.last_name}` : ''}</h3>
                </div>
                {loading ? (
                    <div className="p-8 text-slate-500 text-center">Loading compensation rules...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">User</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Coverage Family</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Agency Max Comp %</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">User Payout %</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Advance Months</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Effective Date</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Source</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {enrichedRules.map(rule => (
                                <tr key={rule.id} className="hover:bg-slate-800/40">
                                    <td className="px-6 py-4 font-medium text-slate-200">
                                        {rule.first_name} {rule.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">
                                        {rule.membership_role === 'ORG_OWNER' ? 'Agency Owner' : rule.membership_role === 'ORG_MANAGER' ? 'Manager' : rule.membership_role === 'ORG_AGENT' ? 'Agent' : rule.membership_role}
                                    </td>
                                    <td className="px-6 py-4 text-slate-400 font-medium">
                                        {rule.carrier_name || 'All Carriers'}
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">
                                        {rule.carrier_product_name || 'All Products'}
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">{rule.product_type}</td>
                                    <td className="px-6 py-4 text-right text-slate-400 font-medium">{rule.agency_max_comp ? `${rule.agency_max_comp}%` : '-'}</td>
                                    <td className="px-6 py-4 text-right font-mono font-medium text-brand-navy">
                                        {parseFloat(rule.payout_percent).toFixed(2)}%
                                    </td>
                                    <td className="px-6 py-4 text-right text-slate-400 font-mono text-[13px]">{rule.advance_months} MO</td>
                                    <td className="px-6 py-4 text-slate-500 text-[13px] text-right">
                                        {new Date(rule.effective_start_date).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${rule.source === 'Template' ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20' : 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20'}`}>
                                            {rule.source}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        {(!rule.effective_end_date || new Date(rule.effective_end_date) > new Date()) ? (
                                            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                                                Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-slate-300 ring-1 ring-inset ring-slate-600/20">
                                                Expired
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {enrichedRules.length === 0 && (
                                <tr>
                                    <td colSpan={11} className="px-6 py-8 text-center text-slate-500">No compensation rules configured.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
