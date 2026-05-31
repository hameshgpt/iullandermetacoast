import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AlertCircle, HelpCircle, CheckCircle2, Sparkles, Check, X, ShieldAlert, Layers, ExternalLink } from 'lucide-react';

export function UnmappedSpendTab() {
    const queryClient = useQueryClient();
    const [selectedRow, setSelectedRow] = React.useState<any>(null);
    const [previewStats, setPreviewStats] = React.useState<any>(null);
    
    // States for Bulk Apply & Sugestions actions
    const [bulkApplyPreview, setBulkApplyPreview] = React.useState<boolean>(false);
    const [dismissedSuggestions, setDismissedSuggestions] = React.useState<string[]>([]);
    const [ignoredSuggestions, setIgnoredSuggestions] = React.useState<string[]>([]);

    // 1. Fetch raw unmapped spend rows
    const { data: res, isLoading: isUnmappedLoading } = useQuery({
        queryKey: ['unmapped_spend'],
        queryFn: () => apiClient<any>('/api/admin/mapping/unmapped')
    });

    // 2. Fetch suggested mappings
    const { data: suggestedRes, isLoading: isSuggestionsLoading } = useQuery({
        queryKey: ['suggested_mappings'],
        queryFn: () => apiClient<any>('/api/admin/mapping/suggested')
    });

    const previewMutation = useMutation({
        mutationFn: (data: any) => apiClient('/api/admin/mapping/preview', { method: 'POST', body: JSON.stringify(data) }),
        onSuccess: (data: any) => setPreviewStats(data.data)
    });

    const resolveMutation = useMutation({
        mutationFn: (data: any) => apiClient('/api/admin/mapping/unmapped', { method: 'POST', body: JSON.stringify(data) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['unmapped_spend'] });
            queryClient.invalidateQueries({ queryKey: ['campaign_mappings'] });
            queryClient.invalidateQueries({ queryKey: ['suggested_mappings'] });
            setSelectedRow(null);
            setPreviewStats(null);
        }
    });

    // 3. Bulk apply mutation
    const bulkApplyMutation = useMutation({
        mutationFn: (payload: any) => apiClient('/api/admin/mapping/bulk-apply', { method: 'POST', body: JSON.stringify(payload) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['unmapped_spend'] });
            queryClient.invalidateQueries({ queryKey: ['campaign_mappings'] });
            queryClient.invalidateQueries({ queryKey: ['suggested_mappings'] });
            setBulkApplyPreview(false);
        }
    });

    const unmapped = res?.data || [];
    const rawSuggestions = suggestedRes?.data || [];

    // Filter out dismissed or ignored suggestions
    const suggestions = rawSuggestions.filter((s: any) => 
        !dismissedSuggestions.includes(s.campaign_id) && 
        !ignoredSuggestions.includes(s.campaign_id)
    );

    const highConfidenceSuggestions = suggestions.filter((s: any) => s.confidence === 'HIGH');
    const mediumLowSuggestions = suggestions.filter((s: any) => s.confidence !== 'HIGH');

    const totalHighSpend = highConfidenceSuggestions.reduce((sum: number, s: any) => sum + s.spend_total, 0);
    const totalHighCount = highConfidenceSuggestions.reduce((sum: number, s: any) => sum + s.row_count, 0);

    const totalMediumLowSpend = mediumLowSuggestions.reduce((sum: number, s: any) => sum + s.spend_total, 0);
    const totalMediumLowCount = mediumLowSuggestions.reduce((sum: number, s: any) => sum + s.row_count, 0);

    const handlePreview = (e: React.MouseEvent) => {
        e.preventDefault();
        const form = (e.target as HTMLElement).closest('form');
        if (!form) return;
        const fd = new FormData(form);
        previewMutation.mutate({
            ad_group_id: fd.get('ad_group_id'),
            campaign_id: fd.get('campaign_id'),
            did_number: fd.get('did_number'),
            campaign_name: fd.get('campaign_name')
        });
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const fd = new FormData(e.target as HTMLFormElement);
        resolveMutation.mutate({
            mapping: {
                google_customer_id: fd.get('google_customer_id'),
                campaign_id: fd.get('campaign_id'),
                campaign_name: fd.get('campaign_name'),
                ad_group_id: fd.get('ad_group_id'),
                ad_group_name: fd.get('ad_group_name'),
                did_number: fd.get('did_number'),
                carrier: fd.get('carrier'),
                carrier_id: fd.get('carrier_id'),
                agent_id: fd.get('agent_id') || null,
                organization_id: fd.get('organization_id') || '11111111-1111-1111-1111-111111111111',
                allocation_mode: fd.get('allocation_mode') || 'DIRECT_ORG',
                source: 'MANUAL_RESOLVER'
            },
            matchIds: unmapped
                .filter((r: any) => r.source_campaign_id === fd.get('campaign_id'))
                .map((r: any) => r.allocation_id)
        });
    };

    const handleApplyInstant = (sugg: any) => {
        bulkApplyMutation.mutate({
            suggestions: [sugg]
        });
    };

    const handleOpenReview = (sugg: any) => {
        setSelectedRow({
            source_campaign_id: sugg.campaign_id,
            source_campaign_name: sugg.campaign_name,
            source_ad_group_id: sugg.ad_group_id || 'UNSPECIFIED',
            source_ad_group_name: sugg.ad_group_name || 'UNSPECIFIED',
            did_number: sugg.suggested_did_number || '',
            did_label: sugg.suggested_did_label || '',
            google_customer_id: sugg.google_customer_id,
            suggested_carrier_name: sugg.suggested_carrier_name || '',
            suggested_carrier_id: sugg.suggested_carrier_id || '',
            suggested_organization_id: sugg.suggested_organization_id || '11111111-1111-1111-1111-111111111111',
            suggested_allocation_mode: sugg.suggested_allocation_mode || 'DIRECT_ORG'
        });
    };

    const handleConfirmBulkApply = () => {
        bulkApplyMutation.mutate({
            action: 'BULK_APPLY_HIGH_CONFIDENCE'
        });
    };

    return (
        <div className="space-y-8">
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
                        <span>Unmapped Spend Inbox</span>
                        {highConfidenceSuggestions.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 bg-emerald-900/30 border border-emerald-200 rounded-full animate-pulse">
                                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                                {highConfidenceSuggestions.length} Suggested Mappings Ready
                            </span>
                        )}
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">Automatically resolve or manually map incoming Google Ads spend against your CRM carrier inventory.</p>
                </div>
                {highConfidenceSuggestions.length > 0 && (
                    <button 
                        onClick={() => setBulkApplyPreview(true)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl transition-all shadow-xl shadow-emerald-600/10 hover:shadow-emerald-600/20 hover:-translate-y-0.5"
                    >
                        <Sparkles className="w-4 h-4" />
                        <span>Bulk Apply High Confidence</span>
                    </button>
                )}
            </div>

            {/* Suggested Mappings Section */}
            {suggestions.length > 0 && (
                <div className="bg-slate-800 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-brand-navy" />
                            <h4 className="font-semibold text-slate-200 text-base">Suggested Campaign Mappings</h4>
                        </div>
                        <span className="text-xs text-slate-500 font-medium">Derived from CRM carrier & DID inventory</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl divide-y divide-slate-800">
                        {suggestions.map((s: any) => (
                            <div key={s.campaign_id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-800/40/50 transition-colors">
                                <div className="space-y-1.5 flex-1">
                                    <div className="flex items-center flex-wrap gap-2">
                                        <span className="font-semibold text-slate-100 text-sm">{s.campaign_name}</span>
                                        {s.ad_group_name && <span className="text-xs text-slate-400 font-mono">({s.ad_group_name})</span>}
                                        
                                        {/* Confidence Badge */}
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                                            s.confidence === 'HIGH' 
                                                ? 'bg-emerald-900/30 text-emerald-400 border border-emerald-800/50' 
                                                : s.confidence === 'MEDIUM'
                                                    ? 'bg-amber-900/30 text-amber-300 border border-amber-800/50'
                                                    : 'bg-slate-100 text-slate-600'
                                        }`}>
                                            {s.confidence} Confidence
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                        <span className="font-medium text-amber-300 bg-amber-900/30 px-1.5 py-0.5 rounded">
                                            {s.row_count} rows affected • ${s.spend_total.toFixed(2)}
                                        </span>
                                        {s.suggested_carrier_name && (
                                            <span className="flex items-center gap-1">
                                                <strong>Carrier:</strong> {s.suggested_carrier_name}
                                            </span>
                                        )}
                                        {s.suggested_did_number && (
                                            <span className="flex items-center gap-1 font-mono">
                                                <strong>DID:</strong> {s.suggested_did_number}
                                            </span>
                                        )}
                                        {s.suggested_landing_url && (
                                            <span className="flex items-center gap-1">
                                                <strong>URL:</strong>
                                                <a href={s.suggested_landing_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-brand-navy hover:underline font-mono truncate max-w-[150px]">
                                                    {s.suggested_landing_url}
                                                    <ExternalLink className="w-2.5 h-2.5" />
                                                </a>
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-400 italic font-medium">Reason: {s.reason}</p>
                                </div>

                                <div className="flex items-center gap-2 lg:shrink-0">
                                    {s.confidence === 'HIGH' ? (
                                        <button 
                                            onClick={() => handleApplyInstant(s)}
                                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xl"
                                        >
                                            Apply
                                        </button>
                                    ) : (
                                        <button 
                                            onClick={() => handleOpenReview(s)}
                                            className="px-3.5 py-1.5 text-xs font-semibold text-brand-navy bg-brand-navy/10 hover:bg-brand-navy/20 rounded-lg transition-colors"
                                        >
                                            Review Suggested Mapping
                                        </button>
                                    )}

                                    <button 
                                        onClick={() => setDismissedSuggestions([...dismissedSuggestions, s.campaign_id])}
                                        className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                                        title="Dismiss/Ignore Suggestion"
                                    >
                                        Ignore
                                    </button>

                                    <button 
                                        onClick={() => setIgnoredSuggestions([...ignoredSuggestions, s.campaign_id])}
                                        className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                                        title="Keep Unallocated"
                                    >
                                        Keep Unallocated
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Unallocated Raw Spend Section */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-slate-200 text-base">Unallocated Raw Spend Rows</h4>
                    <span className="text-xs text-slate-500 font-medium">Showing latest {unmapped.length} unallocated records</span>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="bg-slate-800 border-b border-slate-800 text-slate-500">
                                <tr>
                                    <th className="px-6 py-4 font-medium">Attribution Date</th>
                                    <th className="px-6 py-4 font-medium">Spend</th>
                                    <th className="px-6 py-4 font-medium">Campaign / Ad Group</th>
                                    <th className="px-6 py-4 font-medium">DID Number</th>
                                    <th className="px-6 py-4 font-medium text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {isUnmappedLoading ? (
                                    <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-500">Loading unmapped spend...</td></tr>
                                ) : unmapped.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-500">
                                                <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
                                                <span className="font-medium text-slate-850">Inbox Zero!</span>
                                                <span className="text-sm mt-1">All spend is currently mapped.</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : unmapped.map((r: any) => (
                                    <tr key={r.allocation_id} className="hover:bg-slate-800/40/50 transition-colors">
                                        <td className="px-6 py-4 text-slate-300">{new Date(r.attribution_date).toLocaleDateString()}</td>
                                        <td className="px-6 py-4 font-medium text-amber-300">${Number(r.allocated_amount).toFixed(2)}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col text-slate-600">
                                                <span className="font-semibold text-slate-850">{r.source_campaign_name || r.source_campaign_id}</span>
                                                <span className="text-xs text-slate-400">{r.source_ad_group_name || r.source_ad_group_id}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-slate-600 font-mono">{r.did_number || '-'}</td>
                                        <td className="px-6 py-4 text-right">
                                            <button 
                                                onClick={() => setSelectedRow({
                                                    source_campaign_id: r.source_campaign_id,
                                                    source_campaign_name: r.campaign_name,
                                                    source_ad_group_id: r.source_ad_group_id || 'UNSPECIFIED',
                                                    source_ad_group_name: r.ad_group_name || 'UNSPECIFIED',
                                                    did_number: r.metadata?.did_number || '',
                                                    google_customer_id: r.source_account_id
                                                })}
                                                className="px-3.5 py-1.5 text-xs font-semibold text-brand-navy bg-brand-navy/10 rounded-lg hover:bg-brand-navy/20 transition-colors"
                                            >
                                                Resolve Mappings
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Resolve Modal */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity">
                    <div className="bg-slate-900 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col border border-slate-800">
                        <div className="p-6 border-b border-slate-800 shrink-0 bg-slate-800/50">
                            <div className="flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-brand-navy" />
                                <h2 className="text-xl font-bold text-slate-100">Resolve Unmapped Spend Mapping</h2>
                            </div>
                            <p className="text-sm text-slate-500 mt-1">Configure mapping allocation rules for company intercept campaigns.</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            {selectedRow.suggested_carrier_name && (
                                <div className="p-4 bg-emerald-900/30 border border-emerald-200/80 rounded-xl flex gap-3">
                                    <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                                    <div>
                                        <h4 className="text-sm font-semibold text-emerald-800">Auto-Resolver Suggested Mapping</h4>
                                        <p className="text-xs text-slate-650 mt-0.5">We suggest matching this to Carrier <strong>{selectedRow.suggested_carrier_name}</strong> allocated <strong>DIRECT_ORG</strong> to Meta Coast HQ.</p>
                                    </div>
                                </div>
                            )}

                            <form id="resolve-form" onSubmit={handleSave} className="space-y-6">
                                <input type="hidden" name="google_customer_id" defaultValue={selectedRow.google_customer_id} />
                                <input type="hidden" name="carrier_id" defaultValue={selectedRow.suggested_carrier_id} />

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Ad Group ID (Preferred)</label>
                                        <input name="ad_group_id" defaultValue={selectedRow.source_ad_group_id} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-mono" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Campaign ID</label>
                                        <input name="campaign_id" defaultValue={selectedRow.source_campaign_id} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-mono" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">DID Number (Acceptable)</label>
                                        <input name="did_number" defaultValue={selectedRow.did_number} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-mono" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Pattern (Fallback)</label>
                                        <input name="campaign_name" defaultValue={selectedRow.source_campaign_name} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-medium" />
                                    </div>
                                </div>
                                <hr className="border-slate-800" />
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Carrier</label>
                                        <input name="carrier" required defaultValue={selectedRow.suggested_carrier_name} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-medium" placeholder="e.g. MassMutual" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Allocation Mode</label>
                                        <select name="allocation_mode" defaultValue={selectedRow.suggested_allocation_mode || 'DIRECT_ORG'} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-medium">
                                            <option value="DIRECT_ORG">Direct to Organization</option>
                                            <option value="DIRECT_AGENT">Direct to Agent</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Agent ID</label>
                                        <input name="agent_id" defaultValue="" className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-mono" placeholder="Default DIRECT_ORG (none)" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Organization ID</label>
                                        <input name="organization_id" defaultValue={selectedRow.suggested_organization_id || '11111111-1111-1111-1111-111111111111'} className="w-full px-3.5 py-2.5 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-navy text-sm text-slate-200 font-mono" />
                                    </div>
                                </div>
                            </form>

                            {previewStats && (
                                <div className="p-4 bg-brand-navy/5 border border-brand-navy/20 rounded-xl transition-all">
                                    <div className="flex items-start gap-3">
                                        <HelpCircle className="w-5 h-5 text-brand-navy shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-semibold text-brand-navy text-sm">Preview Validation</h4>
                                            <p className="text-xs text-slate-600 mt-1">If saved, this rule will retroactively resolve:</p>
                                            <ul className="list-disc pl-5 mt-2 text-xs text-slate-300 space-y-1">
                                                <li><strong>{previewStats.matchedRows}</strong> unallocated rows</li>
                                                <li><strong>${Number(previewStats.matchedSpend).toFixed(2)}</strong> in total spend</li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="p-6 border-t border-slate-800 flex items-center justify-between bg-slate-800 shrink-0">
                            <button onClick={(e) => handlePreview(e)} disabled={previewMutation.isPending} className="px-4 py-2 text-sm font-semibold text-brand-navy bg-brand-navy/10 hover:bg-brand-navy/20 rounded-xl transition-colors">
                                {previewMutation.isPending ? 'Testing...' : 'Test Rule'}
                            </button>
                            <div className="flex items-center gap-3">
                                <button type="button" onClick={() => setSelectedRow(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors">
                                    Cancel
                                </button>
                                <button type="submit" form="resolve-form" disabled={resolveMutation.isPending} className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-50">
                                    {resolveMutation.isPending ? 'Saving...' : 'Save & Resolve'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Apply Preview Modal */}
            {bulkApplyPreview && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity">
                    <div className="bg-slate-900 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col border border-slate-800">
                        <div className="p-6 border-b border-slate-800 shrink-0 bg-emerald-900/30/50">
                            <div className="flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-emerald-400" />
                                <h2 className="text-xl font-bold text-slate-100">Confirm Bulk Apply High Confidence</h2>
                            </div>
                            <p className="text-sm text-slate-500 mt-1">Review the preview of campaign mappings and spend allocations before applying.</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            {/* Summary Metrics */}
                            <div className="grid grid-cols-3 gap-4">
                                <div className="p-4 bg-slate-800 border border-slate-800 rounded-xl text-center">
                                    <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Campaigns Mapped</span>
                                    <span className="block text-2xl font-bold text-slate-200 mt-1">{highConfidenceSuggestions.length}</span>
                                </div>
                                <div className="p-4 bg-slate-800 border border-slate-800 rounded-xl text-center">
                                    <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Rows Affected</span>
                                    <span className="block text-2xl font-bold text-slate-200 mt-1">{totalHighCount}</span>
                                </div>
                                <div className="p-4 bg-slate-800 border border-slate-800 rounded-xl text-center">
                                    <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Spend Allocated</span>
                                    <span className="block text-2xl font-bold text-emerald-400 mt-1">${totalHighSpend.toFixed(2)}</span>
                                </div>
                            </div>

                            {/* Detailed mapping list */}
                            <div className="space-y-3">
                                <h4 className="text-sm font-semibold text-slate-200">Suggested Mappings to Create:</h4>
                                <div className="border border-slate-800 rounded-xl divide-y divide-slate-150 overflow-hidden max-h-[25vh] overflow-y-auto">
                                    {highConfidenceSuggestions.map((s: any) => (
                                        <div key={s.campaign_id} className="p-3 text-xs flex justify-between items-center bg-slate-900">
                                            <div>
                                                <span className="font-semibold text-slate-850 block">{s.campaign_name}</span>
                                                <span className="text-slate-500">
                                                    Carrier: <strong>{s.suggested_carrier_name || '-'}</strong> • Organization: Meta Coast HQ
                                                </span>
                                            </div>
                                            <span className="font-semibold text-amber-300 bg-amber-900/30 px-2 py-0.5 rounded shrink-0">
                                                ${s.spend_total.toFixed(2)} ({s.row_count} rows)
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Remaining Unallocated */}
                            <div className="p-4 bg-amber-900/30 border border-amber-200/80 rounded-xl flex gap-3">
                                <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                                <div>
                                    <h4 className="text-sm font-semibold text-amber-800">Remaining UNALLOCATED Spend</h4>
                                    <p className="text-xs text-slate-650 mt-1">
                                        The following <strong>{mediumLowSuggestions.length} campaigns</strong> ({totalMediumLowCount} rows, ${totalMediumLowSpend.toFixed(2)} spend) have MEDIUM or LOW confidence and will **remain UNALLOCATED**. You must manually review and approve them individually:
                                    </p>
                                    <ul className="list-disc pl-5 mt-2 text-xs text-slate-650 space-y-1">
                                        {mediumLowSuggestions.map((s: any) => (
                                            <li key={s.campaign_id}>
                                                {s.campaign_name} (${s.spend_total.toFixed(2)} - {s.confidence} Confidence)
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            <p className="text-xs text-slate-500 leading-relaxed">
                                Note: This operation is idempotent and reversible. An auditable log event will be created. The raw imported spend records will not be mutated.
                            </p>
                        </div>
                        <div className="p-6 border-t border-slate-800 flex items-center justify-end bg-slate-800 shrink-0 gap-3">
                            <button type="button" onClick={() => setBulkApplyPreview(false)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors">
                                Cancel
                            </button>
                            <button onClick={handleConfirmBulkApply} disabled={bulkApplyMutation.isPending} className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-50">
                                {bulkApplyMutation.isPending ? 'Applying...' : 'Confirm & Bulk Apply'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
