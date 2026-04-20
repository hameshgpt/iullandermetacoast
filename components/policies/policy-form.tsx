'use client';

import * as React from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { hasCapability, useUser } from '@/hooks/use-user';

interface PolicyFormProps {
    initialData?: any;
    applicationIdOverride?: string;
    onSuccess?: (policy: any) => void;
    onCancel?: () => void;
}

export function PolicyForm({ initialData, applicationIdOverride, onSuccess, onCancel }: PolicyFormProps) {
    const queryClient = useQueryClient();
    const { data: user } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const isEditing = !!initialData;

    const [formData, setFormData] = React.useState({
        application_id: initialData?.application_id || applicationIdOverride || '',
        policy_number: initialData?.policy_number || '',
        carrier_id: initialData?.carrier_id || '',
        issued_product_variant: initialData?.issued_product_variant || '',
        status: initialData?.status || 'PENDING',
        effective_date: initialData?.effective_date ? new Date(initialData.effective_date).toISOString().split('T')[0] : '',
    });

    const mutation = useMutation({
        mutationFn: (data: typeof formData) => {
            const endpoint = isEditing ? `/api/policies/${initialData.id}` : '/api/policies';
            const method = isEditing ? 'PATCH' : 'POST';
            return apiClient<any>(endpoint, { method, body: JSON.stringify(data) });
        },
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.policies.all });
            if (onSuccess) onSuccess(res.data);
        }
    });

    const { data: carriersEnv } = useQuery({
        queryKey: queryKeys.carriers.all,
        queryFn: () => apiClient<any[]>('/api/carriers')
    });
    const carriers = carriersEnv?.data || [];

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate(formData);
    };

    if (!isOps) {
        return (
            <div className="p-4 bg-red-50 text-red-900 border border-red-200 rounded-md">
                <strong>Access Denied:</strong> Only Operations and Administrator roles can explicitly write Policy bindings.
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-4 py-3 px-4" />
            )}
            
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <label className="block text-sm font-medium leading-6 text-slate-900">Application ID Reference</label>
                    <input
                        type="text"
                        name="application_id"
                        required
                        disabled={!!applicationIdOverride || isEditing}
                        value={formData.application_id}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-slate-50 font-mono text-xs"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Policy Number</label>
                    <input
                        type="text"
                        name="policy_number"
                        required
                        value={formData.policy_number}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 uppercase"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Issued Carrier <span className="text-red-500">*</span></label>
                    <select
                        name="carrier_id"
                        required
                        value={formData.carrier_id}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                    >
                        <option value="" disabled>-- Select Issued Carrier --</option>
                        {carriers.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Status</label>
                    <select
                        name="status"
                        required
                        value={formData.status}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                    >
                        <option value="PENDING">Pending (Issued)</option>
                        <option value="IN_FORCE">In Force</option>
                        <option value="CANCELLED">Cancelled</option>
                        <option value="LAPSED">Lapsed</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">
                        Issued Product Class <span className="text-red-500">*</span>
                    </label>
                    <select
                        name="issued_product_variant"
                        required
                        value={formData.issued_product_variant}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                    >
                        <option value="" disabled>-- Required --</option>
                        <option value="STANDARD">Standard</option>
                        <option value="GRADED">Graded</option>
                        <option value="GUARANTEED_ISSUE">Guaranteed Issue / GI</option>
                    </select>
                    <p className="mt-1 text-[10px] text-slate-500 leading-tight">Must match the actual issued policy class. Cannot be left blank to ensure exact engine payout.</p>
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Effective Date / Issue Date (Optional)</label>
                    <input
                        type="date"
                        name="effective_date"
                        value={formData.effective_date}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={mutation.isPending}
                        className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                )}
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    {isEditing ? 'Save Policy' : 'Issue Direct'}
                </button>
            </div>
        </form>
    );
}
