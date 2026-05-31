import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, CheckCircle2, XCircle, Phone } from 'lucide-react';

export function CarrierInventoryTab() {
    const queryClient = useQueryClient();
    const [isAddModalOpen, setAddModalOpen] = React.useState(false);

    const { data: res, isLoading } = useQuery({
        queryKey: ['carrier_inventory'],
        queryFn: () => apiClient<any>('/api/admin/mapping/carriers')
    });

    const saveMutation = useMutation({
        mutationFn: (data: any) => apiClient('/api/admin/mapping/carriers', { method: 'POST', body: JSON.stringify(data) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['carrier_inventory'] });
            setAddModalOpen(false);
        }
    });

    const inventory = res?.data || [];

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const fd = new FormData(e.target as HTMLFormElement);
        saveMutation.mutate({
            carrier_name: fd.get('carrier_name'),
            did_number: fd.get('did_number'),
            did_label: fd.get('did_label'),
            landing_domain: fd.get('landing_domain'),
            is_active: fd.get('is_active') === 'true'
        });
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-slate-100">Carrier & DID Inventory</h3>
                    <p className="text-sm text-slate-500 mt-1">Global registry of canonical incoming phone numbers.</p>
                </div>
                <button onClick={() => setAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-navy rounded-lg hover:bg-brand-navy/90">
                    <Plus className="w-4 h-4" /> Add DID
                </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-800 border-b border-slate-800 text-slate-500">
                            <tr>
                                <th className="px-6 py-4 font-medium">Carrier</th>
                                <th className="px-6 py-4 font-medium">DID Number</th>
                                <th className="px-6 py-4 font-medium">Normalized (E164)</th>
                                <th className="px-6 py-4 font-medium">Label</th>
                                <th className="px-6 py-4 font-medium">Landing Domain</th>
                                <th className="px-6 py-4 font-medium">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {isLoading ? (
                                <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500">Loading inventory...</td></tr>
                            ) : inventory.length === 0 ? (
                                <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500">No DIDs configured.</td></tr>
                            ) : inventory.map((c: any) => (
                                <tr key={c.id} className="hover:bg-slate-800/40/50">
                                    <td className="px-6 py-4 font-medium text-slate-100">{c.carrier_name}</td>
                                    <td className="px-6 py-4 font-medium text-slate-300 flex items-center gap-2">
                                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                                        {c.did_number}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col text-xs text-slate-500 font-mono">
                                            <span>{c.did_number_e164}</span>
                                            <span>{c.did_number_normalized}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-slate-600">{c.did_label || '-'}</td>
                                    <td className="px-6 py-4 text-slate-500">{c.landing_domain || '-'}</td>
                                    <td className="px-6 py-4">
                                        {c.is_active ? (
                                            <span className="inline-flex items-center gap-1.5 text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Active</span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 text-slate-400"><XCircle className="w-4 h-4" /> Inactive</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add DID Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-slate-900 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
                        <div className="p-6 border-b border-slate-800">
                            <h2 className="text-xl font-semibold text-slate-100">Add Carrier DID</h2>
                            <p className="text-sm text-slate-500 mt-1">The system will automatically normalize the DID into an E164 format.</p>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">Carrier Name</label>
                                    <input name="carrier_name" required className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. Transamerica" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">DID Number</label>
                                    <input name="did_number" required className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. (800) 555-0199" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">Label (Optional)</label>
                                    <input name="did_label" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. Main TV Spot" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">Landing Domain (Optional)</label>
                                    <input name="landing_domain" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy" placeholder="e.g. transamerica.com" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1">Status</label>
                                    <select name="is_active" className="w-full px-3 py-2 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-navy">
                                        <option value="true">Active</option>
                                        <option value="false">Inactive</option>
                                    </select>
                                </div>
                            </div>
                            <div className="p-6 border-t border-slate-800 flex items-center justify-end gap-3 bg-slate-800">
                                <button type="button" onClick={() => setAddModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                                    Cancel
                                </button>
                                <button type="submit" disabled={saveMutation.isPending} className="px-4 py-2 text-sm font-medium text-white bg-brand-navy hover:bg-brand-navy/90 rounded-lg transition-colors disabled:opacity-50">
                                    {saveMutation.isPending ? 'Saving...' : 'Save DID'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
