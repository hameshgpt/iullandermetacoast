import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Download, Upload, AlertCircle, Edit2, Archive, CheckCircle2 } from 'lucide-react';
import { AddMappingModal } from './AddMappingModal';
import { CsvImportModal } from './CsvImportModal';

export function ActiveMappingsTab() {
    const queryClient = useQueryClient();
    const [isAddModalOpen, setAddModalOpen] = React.useState(false);
    const [isCsvModalOpen, setCsvModalOpen] = React.useState(false);
    const [isEndModalOpen, setEndModalOpen] = React.useState(false);
    const [selectedMapping, setSelectedMapping] = React.useState<any>(null);

    const { data: res, isLoading } = useQuery({
        queryKey: ['campaign_mappings'],
        queryFn: () => apiClient<any>('/api/admin/mapping/campaigns')
    });

    const endMappingMutation = useMutation({
        mutationFn: (data: { id: string, effective_end_date: string }) => 
            apiClient('/api/admin/mapping/campaigns', { method: 'PUT', body: JSON.stringify(data) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['campaign_mappings'] });
            setEndModalOpen(false);
        }
    });

    const mappings = res?.data || [];

    const handleEndClick = (mapping: any) => {
        setSelectedMapping(mapping);
        setEndModalOpen(true);
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-slate-100">Active Mappings</h3>
                    <p className="text-sm text-slate-500 mt-1">Manage deterministic and pattern-based attribution rules.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => setCsvModalOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-slate-900 border border-slate-800 rounded-lg hover:bg-slate-800/40">
                        <Upload className="w-4 h-4" /> Import CSV
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-slate-900 border border-slate-800 rounded-lg hover:bg-slate-800/40">
                        <Download className="w-4 h-4" /> Export
                    </button>
                    <button onClick={() => setAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-navy rounded-lg hover:bg-brand-navy/90">
                        <Plus className="w-4 h-4" /> Add Mapping
                    </button>
                </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-800 border-b border-slate-800 text-slate-500">
                            <tr>
                                <th className="px-6 py-4 font-medium">Carrier</th>
                                <th className="px-6 py-4 font-medium">Match Type</th>
                                <th className="px-6 py-4 font-medium">Rule Definition</th>
                                <th className="px-6 py-4 font-medium">Allocation</th>
                                <th className="px-6 py-4 font-medium">Effective Dates</th>
                                <th className="px-6 py-4 font-medium">Status</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {isLoading ? (
                                <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-500">Loading mappings...</td></tr>
                            ) : mappings.length === 0 ? (
                                <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-500">No mappings found.</td></tr>
                            ) : mappings.map((m: any) => (
                                <tr key={m.id} className="hover:bg-slate-800/40/50">
                                    <td className="px-6 py-4 font-medium text-slate-100">{m.carrier || 'Unknown'}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col gap-1">
                                            <span className="font-medium text-slate-300">{m.type}</span>
                                            <span className={`text-xs ${m.confidence === 'High' ? 'text-emerald-400' : 'text-amber-300'}`}>
                                                {m.confidence} Confidence
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col text-slate-600">
                                            {m.campaign_id && <span>Campaign ID: {m.campaign_id}</span>}
                                            {m.ad_group_id && <span>Ad Group ID: {m.ad_group_id}</span>}
                                            {m.did_number && <span>DID: {m.did_number}</span>}
                                            {m.campaign_name && <span>Pattern: {m.campaign_name}</span>}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-navy/10 text-brand-navy">
                                            {m.allocation_mode}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {m.effective_start_date ? new Date(m.effective_start_date).toLocaleDateString() : 'Always'} 
                                        {' → '}
                                        {m.effective_end_date ? new Date(m.effective_end_date).toLocaleDateString() : 'Forever'}
                                    </td>
                                    <td className="px-6 py-4">
                                        {m.status === 'ACTIVE' ? (
                                            <span className="inline-flex items-center gap-1.5 text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Active</span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 text-slate-500"><Archive className="w-4 h-4" /> Ended</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {m.status === 'ACTIVE' && (
                                            <button 
                                                onClick={() => handleEndClick(m)}
                                                className="text-rose-400 hover:text-rose-400 font-medium text-sm"
                                            >
                                                End Mapping
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* End Mapping Modal */}
            {isEndModalOpen && selectedMapping && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-slate-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="p-6 border-b border-slate-800">
                            <h2 className="text-xl font-semibold text-slate-100">End Mapping</h2>
                            <p className="text-sm text-slate-500 mt-1">This preserves historical attribution but stops applying to new spend.</p>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-amber-900/30 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
                                <AlertCircle className="w-5 h-5 mb-2 text-amber-300" />
                                <p>You are ending the rule for <strong>{selectedMapping.carrier} ({selectedMapping.type})</strong>.</p>
                                <p className="mt-1">Future spend matching this rule will fall into Unallocated.</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Effective End Date</label>
                                <input 
                                    type="date" 
                                    id="end_date"
                                    className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy"
                                    defaultValue={new Date().toISOString().split('T')[0]}
                                />
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-800 flex items-center justify-end gap-3 bg-slate-800">
                            <button onClick={() => setEndModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                                Cancel
                            </button>
                            <button 
                                onClick={() => endMappingMutation.mutate({ 
                                    id: selectedMapping.id, 
                                    effective_end_date: (document.getElementById('end_date') as HTMLInputElement).value 
                                })}
                                disabled={endMappingMutation.isPending}
                                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50"
                            >
                                {endMappingMutation.isPending ? 'Ending...' : 'Confirm End Mapping'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isAddModalOpen && <AddMappingModal onClose={() => setAddModalOpen(false)} />}
            {isCsvModalOpen && <CsvImportModal onClose={() => setCsvModalOpen(false)} />}
        </div>
    );
}
