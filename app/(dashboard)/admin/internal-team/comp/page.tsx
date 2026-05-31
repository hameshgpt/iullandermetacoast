'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';

export default function InternalTeamCompPage() {
    const searchParams = useSearchParams();
    const initialUserId = searchParams.get('userId') || '';

    const [rules, setRules] = useState<any[]>([]);
    const [team, setTeam] = useState<any[]>([]);
    const [contracts, setContracts] = useState<any[]>([]);
    const [orgId, setOrgId] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [showCreate, setShowCreate] = useState(false);
    const [activeTab, setActiveTab] = useState<'BULK' | 'MANUAL'>('BULK');
    const [targetUserId, setTargetUserId] = useState(initialUserId);
    
    // Manual Form State
    const [carrierId, setCarrierId] = useState('');
    const [carrierProductName, setCarrierProductName] = useState('');
    const [productType, setProductType] = useState('');
    const [manualPayoutPercent, setManualPayoutPercent] = useState('');
    
    // Bulk Form State
    const [assignmentType, setAssignmentType] = useState('INTERNAL_PAYOUT');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [submitting, setSubmitting] = useState(false);
    const [createError, setCreateError] = useState('');
    const [createSuccess, setCreateSuccess] = useState('');

    const [templates, setTemplates] = useState<any[]>([]);
    const [managerPersonalPercent, setManagerPersonalPercent] = useState('');
    const [managerOverridePercent, setManagerOverridePercent] = useState('');
    const [agentPersonalPercent, setAgentPersonalPercent] = useState('35');
    const [selectedTemplateId, setSelectedTemplateId] = useState('');
    const [previewRules, setPreviewRules] = useState<any[]>([]);
    const [loadingPreview, setLoadingPreview] = useState(false);

    const targetUser = team.find(m => m.id === targetUserId);
    const isManager = targetUser?.membership_role === 'ORG_MANAGER';

    const defaultAgentTemplate = templates.find(t => t.role_type === 'AGENT' && t.is_default);
    const defaultAgentPayout = defaultAgentTemplate ? parseFloat(defaultAgentTemplate.payout_percent) : 35.00;

    const managerTemplates = templates.filter(t => t.role_type === 'MANAGER');
    const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

    const uniqueCarriers = Array.from(new Set(contracts.map(c => JSON.stringify({id: c.carrier_id, name: c.carrier_name})))).map((s: any) => JSON.parse(s));
    const availableProducts = contracts.filter(c => c.carrier_id === carrierId);

    useEffect(() => {
        fetchData();
    }, [targetUserId]);

    useEffect(() => {
        if (activeTab === 'BULK' && targetUserId && (!isManager || (managerPersonalPercent && managerOverridePercent))) {
            fetchPreview();
        } else {
            setPreviewRules([]);
        }
    }, [activeTab, targetUserId, managerPersonalPercent, managerOverridePercent, isManager]);

    async function fetchData() {
        setLoading(true);
        try {
            const [compRes, tmplRes] = await Promise.all([
                fetch(`/api/admin/internal-team/comp?userId=${targetUserId}`),
                fetch('/api/admin/comp-templates?scope=META_COAST_INTERNAL')
            ]);
            if (!compRes.ok) throw new Error('Failed to fetch comp rules');
            
            const compData = await compRes.json();
            const tmplData = await tmplRes.ok ? await tmplRes.json() : { templates: [] };
            
            setRules(compData.data?.rules || []);
            setContracts(compData.data?.contracts || []);
            setOrgId(compData.data?.organization_id || '');
            setTeam(compData.data?.team || []);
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
            let payload: any = {
                contract_assignment_type: assignmentType,
                effective_start_date: startDate,
                mode: 'preview'
            };
            if (isManager) {
                if (!managerPersonalPercent || !managerOverridePercent) return;
                payload.manager_personal_payout_percent = managerPersonalPercent;
                payload.manager_override_percent = managerOverridePercent;
            } else {
                if (!defaultAgentTemplate?.id) return;
                payload.template_id = defaultAgentTemplate.id;
            }

            const res = await fetch(`/api/admin/agencies/${orgId}/users/${targetUserId}/comp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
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
            if (!targetUserId) throw new Error('Please select an internal user first.');

            let payload: any = {
                contract_assignment_type: assignmentType,
                effective_start_date: startDate,
                phase53_run_id: 'internal_comp_proof_run'
            };

            if (activeTab === 'BULK') {
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    payload.manager_personal_payout_percent = managerPersonalPercent;
                    payload.manager_override_percent = managerOverridePercent;
                } else {
                    payload.payout_percent = agentPersonalPercent;
                    payload.payout_role = 'AGENT';
                }
            } else {
                if (!carrierId || !carrierProductName) {
                    throw new Error('Please fill out all manual override fields');
                }
                payload.carrier_id = carrierId;
                payload.carrier_product_name = carrierProductName;
                payload.product_type = productType;
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    payload.manager_personal_payout_percent = managerPersonalPercent;
                    payload.manager_override_percent = managerOverridePercent;
                } else {
                    if (!manualPayoutPercent) throw new Error('Please fill out payout percent');
                    payload.payout_percent = manualPayoutPercent;
                    payload.payout_role = 'AGENT';
                }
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
            if (activeTab === 'BULK') setSelectedTemplateId(''); setManagerPersonalPercent(''); setManagerOverridePercent(''); setAgentPersonalPercent('35');
            setShowCreate(false);
        } catch (err: any) {
            setCreateError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    // Group rules by created_at to infer source
    const groupedRules = rules.reduce((acc, rule) => {
        const timeKey = new Date(rule.created_at).getTime();
        // Group by 5 second window
        const windowKey = Math.floor(timeKey / 5000);
        if (!acc[windowKey]) acc[windowKey] = [];
        acc[windowKey].push(rule);
        return acc;
    }, {});

    const enrichedRules = rules.map(rule => {
        const timeKey = new Date(rule.created_at).getTime();
        const windowKey = Math.floor(timeKey / 5000);
        const groupCount = groupedRules[windowKey]?.length || 1;
        
        const matchingContract = contracts.find(c => c.carrier_id === rule.carrier_id && c.carrier_product_name === rule.carrier_product_name && c.product_type === rule.product_type);
        const houseMax = matchingContract ? (matchingContract.allowed_agency_retention_percent !== null ? (Number(matchingContract.top_contract_percent) - Number(matchingContract.allowed_agency_retention_percent)) : Number(matchingContract.top_contract_percent)) : null;
        
        return {
            ...rule,
            house_max_comp: houseMax,
            advance_months: matchingContract?.advance_months || 9,
            source: groupCount > 1 ? 'Template' : 'Manual Exception'
        };
    });

    return (
        <div className="w-full relative space-y-6" data-testid="internal-team-comp-page">
            <EntityHeader 
                title="Direct Agent Comp"
                subtitle="Manage direct compensation payouts for Meta Coast internal agents and managers."
                actions={
                    <button 
                        onClick={() => setShowCreate(!showCreate)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-xl hover:bg-brand-navy/90 transition-colors"
                    >
                        {showCreate ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> Set New Payout</>}
                    </button>
                }
            />

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8" data-testid="new-comp-form">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-medium text-slate-200">Assign Compensation</h3>
                        <div className="flex bg-slate-100 p-1 rounded-lg">
                            <button 
                                onClick={() => setActiveTab('BULK')}
                                className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${activeTab === 'BULK' ? 'bg-slate-900 shadow-xl text-brand-navy' : 'text-slate-500 hover:text-slate-300'}`}
                            >
                                Apply Template Across All Products
                            </button>
                            <button 
                                onClick={() => setActiveTab('MANUAL')}
                                className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${activeTab === 'MANUAL' ? 'bg-slate-900 shadow-xl text-brand-navy' : 'text-slate-500 hover:text-slate-300'}`}
                            >
                                Manual Product Exception
                            </button>
                        </div>
                    </div>

                    {createError && <div className="mb-4 p-3 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm" data-testid="create-error">{createError}</div>}
                    {createSuccess && <div className="mb-4 p-4 bg-emerald-900/30 text-emerald-400 rounded-md border border-emerald-800/50 text-sm" data-testid="create-success">{createSuccess}</div>}
                    
                    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-4xl">
                        <div className="col-span-2">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Internal Team Member</label>
                            <select required value={targetUserId} onChange={e => {
                                setTargetUserId(e.target.value);
                                setSelectedTemplateId(''); setManagerPersonalPercent(''); setManagerOverridePercent(''); setAgentPersonalPercent('35');
                            }} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="">-- Select Internal User --</option>
                                {team.map(m => (
                                    <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.membership_role === 'ORG_MANAGER' ? 'Internal Manager' : 'Internal Agent'})</option>
                                ))}
                            </select>
                        </div>

                        {targetUserId && activeTab === 'BULK' && (
                            <div className="col-span-2 space-y-5">
                                {!isManager ? (
                                    <div className="bg-slate-800 border rounded-lg p-4">
                                        <h4 className="text-sm font-medium text-slate-200 mb-1">Internal Agent Standard Payout</h4>
                                        <p className="text-[13px] text-slate-600 mb-2">This standard payout will be applied to all active products in the Meta Coast house schedule.</p>
                                        <div className="flex items-center space-x-6 text-sm">
                                            <div><span className="text-slate-500">Payout:</span> <span className="font-medium text-brand-navy">{defaultAgentPayout}%</span></div>
                                            <div><span className="text-slate-500">Advance:</span> <span className="font-medium text-brand-navy">{defaultAgentTemplate?.advance_months || 9} months</span></div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                                        <div className="col-span-2 sm:col-span-1">
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Manager Personal Production Payout %</label>
                                            <div className="flex items-center gap-2">
                                                <select required={!managerPersonalPercent} value={['40', '45', '50', '55', '60', '65', '70', '75', '80'].includes(managerPersonalPercent) || managerPersonalPercent === '' ? managerPersonalPercent : 'Custom'} onChange={e => {
                                                    if (e.target.value === 'Custom') setManagerPersonalPercent('custom_pending');
                                                    else setManagerPersonalPercent(e.target.value);
                                                }} className="w-full border rounded-lg p-2.5 text-[14px]">
                                                    <option value="">-- Select Payout --</option>
                                                    {['40', '45', '50', '55', '60', '65', '70', '75', '80'].map(o => (
                                                        <option key={o} value={o}>{o}%</option>
                                                    ))}
                                                    <option value="Custom">Custom</option>
                                                </select>
                                                {(!['40', '45', '50', '55', '60', '65', '70', '75', '80', ''].includes(managerPersonalPercent)) && (
                                                    <input required type="number" step="0.01" placeholder="%" value={managerPersonalPercent === 'custom_pending' ? '' : managerPersonalPercent} onChange={e => setManagerPersonalPercent(e.target.value)} className="w-24 border rounded-lg p-2.5 text-[14px]" />
                                                )}
                                            </div>
                                        </div>
                                        <div className="col-span-2 sm:col-span-1">
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Override on Assigned Agents %</label>
                                            <div className="flex items-center gap-2">
                                                <select required={!managerOverridePercent} value={['0', '5', '10', '15', '20', '25'].includes(managerOverridePercent) || managerOverridePercent === '' ? managerOverridePercent : 'Custom'} onChange={e => {
                                                    if (e.target.value === 'Custom') setManagerOverridePercent('custom_pending');
                                                    else setManagerOverridePercent(e.target.value);
                                                }} className="w-full border rounded-lg p-2.5 text-[14px]">
                                                    <option value="">-- Select Override --</option>
                                                    {['0', '5', '10', '15', '20', '25'].map(o => (
                                                        <option key={o} value={o}>{o}%</option>
                                                    ))}
                                                    <option value="Custom">Custom</option>
                                                </select>
                                                {(!['0', '5', '10', '15', '20', '25', ''].includes(managerOverridePercent)) && (
                                                    <input required type="number" step="0.01" placeholder="%" value={managerOverridePercent === 'custom_pending' ? '' : managerOverridePercent} onChange={e => setManagerOverridePercent(e.target.value)} className="w-24 border rounded-lg p-2.5 text-[14px]" />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Applies To</label>
                                    <input readOnly value="All active Meta Coast HQ products" className="w-full sm:w-1/2 border bg-slate-800 rounded-lg p-2.5 text-[14px] text-slate-600" />
                                </div>

                                <div className="grid grid-cols-2 gap-x-6">
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Effective Date</label>
                                        <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                    </div>
                                </div>

                                {previewRules.length > 0 && (
                                    <div className="mt-6">
                                        <h4 className="text-sm font-medium text-slate-200 mb-3">Bulk Preview</h4>
                                        <div className="bg-slate-900 rounded-lg border border-slate-800 overflow-hidden max-h-[300px] overflow-y-auto">
                                            <table className="w-full text-[12px] text-left align-middle border-collapse">
                                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium sticky top-0 z-10">
                                                    <tr>
                                                        <th className="px-4 py-2 whitespace-nowrap">Carrier</th>
                                                        <th className="px-4 py-2 whitespace-nowrap">Carrier Product</th>
                                                        <th className="px-4 py-2 whitespace-nowrap">Coverage Family</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">House Max Comp %</th>
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Personal %</th>}
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Override %</th>}
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">{isManager ? 'Highest Assigned Agent %' : 'Agent Personal %'}</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Total Used %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Remaining Spread %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Effective Date</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-800">
                                                    {previewRules.map((pr, idx) => (
                                                        <tr key={idx} className="hover:bg-slate-800/40/50">
                                                            <td className="px-4 py-2 text-slate-600">{pr.carrier_name}</td>
                                                            <td className="px-4 py-2 text-slate-600">{pr.carrier_product_name}</td>
                                                            <td className="px-4 py-2 text-slate-500">{pr.product_type}</td>
                                                            <td className="px-4 py-2 text-right font-medium text-slate-300">{pr.effectiveCap}%</td>
                                                            {isManager && (
                                                                <td className="px-4 py-2 text-right font-medium text-brand-navy">{pr.managerPersonalPercent}%</td>
                                                            )}
                                                            {isManager && (
                                                                <td className="px-4 py-2 text-right font-medium text-amber-300">{pr.managerOverridePercent}%</td>
                                                            )}
                                                            <td className="px-4 py-2 text-right font-medium text-slate-600">
                                                                {isManager ? (
                                                                    pr.agentPercentFound ? `${pr.agentPercent}%` : <span className="text-slate-400 italic font-normal" title="Projected using default agent template">Projected {defaultAgentPayout}%</span>
                                                                ) : `${pr.agentPercent}%`}
                                                            </td>
                                                            <td className="px-4 py-2 text-right font-medium text-slate-300">
                                                                {isManager ? (pr.agentPercentFound ? pr.agentPercent : defaultAgentPayout) + pr.managerOverridePercent : pr.agentPercent}%
                                                            </td>
                                                            <td className="px-4 py-2 text-right font-medium text-emerald-400">
                                                                {pr.effectiveCap - (isManager ? (pr.agentPercentFound ? pr.agentPercent : defaultAgentPayout) + pr.managerOverridePercent : pr.agentPercent)}%
                                                            </td>
                                                            <td className="px-4 py-2 text-right text-slate-500">{new Date(pr.effective_start_date).toLocaleDateString()}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                                
                                <div className="mt-4 pt-4 border-t border-slate-800 flex items-center space-x-4">
                                    <button type="submit" disabled={submitting || (isManager && (!managerPersonalPercent || !managerOverridePercent)) || loadingPreview} className="px-8 py-3 rounded-lg text-white font-bold tracking-wide text-[13px] bg-brand-navy disabled:opacity-50 transition-colors shadow-xl uppercase">
                                        {submitting ? 'Saving...' : 'Apply Template Across All Products'}
                                    </button>
                                    <button type="button" onClick={fetchPreview} disabled={loadingPreview || (isManager && (!managerPersonalPercent || !managerOverridePercent))} className="px-6 py-3 rounded-lg text-brand-navy font-bold tracking-wide text-[13px] bg-slate-900 border border-slate-800 hover:bg-slate-800/40 disabled:opacity-50 transition-colors shadow-xl uppercase">
                                        {loadingPreview ? 'Loading...' : 'Preview Rules'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {targetUserId && activeTab === 'MANUAL' && (
                            <div className="col-span-2 space-y-5">
                                <div className="grid grid-cols-2 gap-x-6 gap-y-5">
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
                                        <input required readOnly value={productType} className="w-full border bg-slate-800 rounded-lg p-2.5 text-[14px]" placeholder="Auto-populated" />
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Payout %</label>
                                        <input required type="number" step="0.01" value={manualPayoutPercent} onChange={e => setManualPayoutPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" placeholder="e.g. 50" />
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Effective Date</label>
                                        <input required type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                    </div>
                                </div>
                                <div className="mt-4 pt-4 border-t border-slate-800">
                                    <button type="submit" disabled={submitting || !carrierProductName || !manualPayoutPercent} className="px-8 py-3 rounded-lg text-white font-bold tracking-wide text-[13px] bg-brand-navy disabled:opacity-50 transition-colors shadow-xl uppercase">
                                        {submitting ? 'Saving...' : 'Apply Exception Override'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </form>
                </div>
            )}

            {error && <div className="p-4 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm">{error}</div>}

            <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-800">
                    <h3 className="text-[15px] font-medium text-slate-200">Current Payouts {targetUserId && team.find(m => m.id === targetUserId) ? `for ${team.find(m => m.id === targetUserId)?.first_name} ${team.find(m => m.id === targetUserId)?.last_name}` : ''}</h3>
                </div>
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading compensation rules...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse" data-testid="internal-comp-table">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Coverage Family</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">House Max Comp %</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">User Payout %</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Advance Months</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Effective Date</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Source</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {enrichedRules.map(rule => (
                                <tr key={rule.id} className="hover:bg-slate-800/40/50">
                                    <td className="px-6 py-4 text-slate-600 font-medium">{rule.carrier_name || 'All Carriers'}</td>
                                    <td className="px-6 py-4 text-slate-600">{rule.carrier_product_name || 'All Products'}</td>
                                    <td className="px-6 py-4 text-slate-500">{rule.product_type}</td>
                                    <td className="px-6 py-4 text-right text-slate-500 font-medium">{rule.house_max_comp ? `${rule.house_max_comp}%` : '-'}</td>
                                    <td className="px-6 py-4 text-right font-medium text-brand-navy">
                                        {parseFloat(rule.payout_percent).toFixed(2)}%
                                    </td>
                                    <td className="px-6 py-4 text-right text-slate-500 font-mono text-[13px]">{rule.advance_months} MO</td>
                                    <td className="px-6 py-4 text-right text-slate-500">
                                        {new Date(rule.effective_start_date).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${rule.source === 'Template' ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20' : 'bg-amber-900/30 text-amber-300 ring-1 ring-inset ring-amber-600/20'}`}>
                                            {rule.source}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {enrichedRules.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                                        {targetUserId ? 'No compensation rules found for this user.' : 'Select a user to view their compensation rules.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
