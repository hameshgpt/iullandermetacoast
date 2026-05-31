import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export function AddMappingModal({ onClose }: { onClose: () => void }) {
    const queryClient = useQueryClient();
    
    const saveMutation = useMutation({
        mutationFn: (data: any) => apiClient('/api/admin/mapping/campaigns', { method: 'POST', body: JSON.stringify(data) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['campaign_mappings'] });
            onClose();
        }
    });

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const fd = new FormData(e.target as HTMLFormElement);
        saveMutation.mutate({
            google_customer_id: fd.get('google_customer_id') || null,
            campaign_id: fd.get('campaign_id') || null,
            campaign_name: fd.get('campaign_name') || null,
            ad_group_id: fd.get('ad_group_id') || null,
            ad_group_name: fd.get('ad_group_name') || null,
            did_number: fd.get('did_number') || null,
            carrier: fd.get('carrier') || null,
            agent_id: fd.get('agent_id') || null,
            organization_id: fd.get('organization_id') || null,
            allocation_mode: fd.get('allocation_mode'),
            effective_start_date: fd.get('effective_start_date') || null
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-slate-900 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
                <div className="p-6 border-b border-slate-800 shrink-0">
                    <h2 className="text-xl font-semibold text-slate-100">Add Active Mapping</h2>
                    <p className="text-sm text-slate-500 mt-1">Prefer exact Ad Group / Campaign mapping over fallback Pattern matching.</p>
                </div>
                <div className="flex-1 overflow-y-auto p-6">
                    <form id="add-mapping-form" onSubmit={handleSave} className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Ad Group ID <span className="text-emerald-400 text-xs ml-1">(Best)</span></label>
                                <input name="ad_group_id" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. 1234567890" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Campaign ID <span className="text-emerald-400 text-xs ml-1">(Best)</span></label>
                                <input name="campaign_id" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. 1234567890" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">DID Number <span className="text-amber-300 text-xs ml-1">(Acceptable)</span></label>
                                <input name="did_number" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. 800-555-0199" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Pattern <span className="text-rose-400 text-xs ml-1">(Lowest Confidence)</span></label>
                                <input name="campaign_name" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. MassMutual - TV" />
                            </div>
                        </div>
                        <hr className="border-slate-800" />
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Carrier</label>
                                <input name="carrier" required className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. MassMutual" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Effective Start Date</label>
                                <input type="date" name="effective_start_date" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" defaultValue={new Date().toISOString().split('T')[0]} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Allocation Mode</label>
                                <select name="allocation_mode" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy">
                                    <option value="DIRECT_AGENT">Direct to Agent</option>
                                    <option value="DIRECT_ORG">Direct to Organization</option>
                                    <option value="UNALLOCATED">Explicitly Unallocate</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Google Customer ID</label>
                                <input name="google_customer_id" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy font-mono text-xs" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Agent ID</label>
                                <input name="agent_id" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy font-mono text-xs" placeholder="UUID" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Organization ID</label>
                                <input name="organization_id" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy font-mono text-xs" placeholder="UUID" />
                            </div>
                        </div>
                    </form>
                </div>
                <div className="p-6 border-t border-slate-800 flex items-center justify-end gap-3 bg-slate-800 shrink-0">
                    <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                        Cancel
                    </button>
                    <button type="submit" form="add-mapping-form" disabled={saveMutation.isPending} className="px-4 py-2 text-sm font-medium text-white bg-brand-navy hover:bg-brand-navy/90 rounded-lg transition-colors disabled:opacity-50">
                        {saveMutation.isPending ? 'Saving...' : 'Save Mapping'}
                    </button>
                </div>
            </div>
        </div>
    );
}
