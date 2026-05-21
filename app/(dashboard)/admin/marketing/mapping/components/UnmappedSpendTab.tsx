import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AlertCircle, HelpCircle, CheckCircle2 } from 'lucide-react';

export function UnmappedSpendTab() {
    const queryClient = useQueryClient();
    const [selectedRow, setSelectedRow] = React.useState<any>(null);
    const [previewStats, setPreviewStats] = React.useState<any>(null);

    const { data: res, isLoading } = useQuery({
        queryKey: ['unmapped_spend'],
        queryFn: () => apiClient<any>('/api/admin/mapping/unmapped')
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
            setSelectedRow(null);
            setPreviewStats(null);
        }
    });

    const unmapped = res?.data || [];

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
                agent_id: fd.get('agent_id'),
                organization_id: fd.get('organization_id'),
                allocation_mode: fd.get('allocation_mode')
            },
            matchIds: [selectedRow.allocation_id] // the current row at minimum
        });
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-slate-900">Unmapped Spend Inbox</h3>
                    <p className="text-sm text-slate-500 mt-1">Review spend that arrived without a valid attribution mapping.</p>
                </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                            <tr>
                                <th className="px-6 py-4 font-medium">Attribution Date</th>
                                <th className="px-6 py-4 font-medium">Spend</th>
                                <th className="px-6 py-4 font-medium">Campaign / Ad Group</th>
                                <th className="px-6 py-4 font-medium">DID Number</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {isLoading ? (
                                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-500">Loading unmapped spend...</td></tr>
                            ) : unmapped.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-slate-500">
                                            <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
                                            <span className="font-medium">Inbox Zero!</span>
                                            <span className="text-sm mt-1">All spend is currently mapped.</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : unmapped.map((r: any) => (
                                <tr key={r.allocation_id} className="hover:bg-slate-50/50">
                                    <td className="px-6 py-4 text-slate-700">{new Date(r.attribution_date).toLocaleDateString()}</td>
                                    <td className="px-6 py-4 font-medium text-amber-700">${Number(r.allocated_amount).toFixed(2)}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col text-slate-600">
                                            <span className="font-medium">{r.source_campaign_name || r.source_campaign_id}</span>
                                            <span className="text-xs text-slate-400">{r.source_ad_group_name || r.source_ad_group_id}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-slate-600 font-mono">{r.did_number || '-'}</td>
                                    <td className="px-6 py-4 text-right">
                                        <button 
                                            onClick={() => setSelectedRow(r)}
                                            className="px-3 py-1.5 text-xs font-medium text-brand-navy bg-brand-navy/10 rounded-lg hover:bg-brand-navy/20"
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

            {/* Resolve Modal */}
            {selectedRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-slate-100 shrink-0">
                            <h2 className="text-xl font-semibold text-slate-900">Resolve Unmapped Spend</h2>
                            <p className="text-sm text-slate-500 mt-1">Create a new rule to map this spend to a Carrier and Agent/Organization.</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6">
                            <form id="resolve-form" onSubmit={handleSave} className="space-y-6">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Ad Group ID (Preferred)</label>
                                        <input name="ad_group_id" defaultValue={selectedRow.source_ad_group_id} className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Campaign ID</label>
                                        <input name="campaign_id" defaultValue={selectedRow.source_campaign_id} className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">DID Number (Acceptable)</label>
                                        <input name="did_number" defaultValue={selectedRow.did_number} className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Pattern (Fallback)</label>
                                        <input name="campaign_name" defaultValue={selectedRow.source_campaign_name} className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" />
                                    </div>
                                </div>
                                <hr className="border-slate-100" />
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Carrier</label>
                                        <input name="carrier" required className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. MassMutual" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Allocation Mode</label>
                                        <select name="allocation_mode" className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy">
                                            <option value="DIRECT_AGENT">Direct to Agent</option>
                                            <option value="DIRECT_ORG">Direct to Organization</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Agent ID</label>
                                        <input name="agent_id" className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy font-mono text-xs" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Organization ID</label>
                                        <input name="organization_id" className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy font-mono text-xs" />
                                    </div>
                                </div>
                            </form>

                            {previewStats && (
                                <div className="mt-6 p-4 bg-brand-navy/5 border border-brand-navy/20 rounded-lg">
                                    <div className="flex items-start gap-3">
                                        <HelpCircle className="w-5 h-5 text-brand-navy shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-semibold text-brand-navy">Preview Validation</h4>
                                            <p className="text-sm text-slate-600 mt-1">If saved, this rule will retroactively resolve:</p>
                                            <ul className="list-disc pl-5 mt-2 text-sm text-slate-700">
                                                <li><strong>{previewStats.matchedRows}</strong> unallocated rows</li>
                                                <li><strong>${Number(previewStats.matchedSpend).toFixed(2)}</strong> in total spend</li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="p-6 border-t border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
                            <button onClick={(e) => handlePreview(e)} disabled={previewMutation.isPending} className="px-4 py-2 text-sm font-medium text-brand-navy bg-brand-navy/10 hover:bg-brand-navy/20 rounded-lg transition-colors">
                                {previewMutation.isPending ? 'Testing...' : 'Test Rule'}
                            </button>
                            <div className="flex items-center gap-3">
                                <button type="button" onClick={() => setSelectedRow(null)} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                                    Cancel
                                </button>
                                <button type="submit" form="resolve-form" disabled={resolveMutation.isPending} className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-50">
                                    {resolveMutation.isPending ? 'Saving...' : 'Save & Resolve'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
