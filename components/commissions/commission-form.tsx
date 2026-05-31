'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { hasCapability, useUser } from '@/hooks/use-user';

interface CommissionFormProps {
    initialData?: any;
    policyIdOverride?: string;
    onSuccess?: (commission: any) => void;
    onCancel?: () => void;
}

export function CommissionForm({ initialData, policyIdOverride, onSuccess, onCancel }: CommissionFormProps) {
    const queryClient = useQueryClient();
    const { data: user } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const isEditing = !!initialData;

    const [formData, setFormData] = React.useState({
        policy_id: initialData?.policy_id || policyIdOverride || '',
        amount: initialData?.amount || '',
        statement_date: initialData?.statement_date ? new Date(initialData.statement_date).toISOString().split('T')[0] : '',
        status: initialData?.status || 'PENDING',
    });

    const mutation = useMutation({
        mutationFn: (data: typeof formData) => {
            const endpoint = isEditing ? `/api/commissions/${initialData.id}` : '/api/commissions';
            const method = isEditing ? 'PATCH' : 'POST';
            
            const payload = {
                status: data.status,
                paid_commission: data.amount ? Number(data.amount) : undefined,
                carrier_statement_date: data.statement_date ? new Date(data.statement_date).toISOString() : undefined,
            };
            
            return apiClient<any>(endpoint, { method, body: JSON.stringify(payload) });
        },
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.commissions.all });
            if (onSuccess) onSuccess(res.data);
        }
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate(formData);
    };

    if (!isOps) {
        return (
            <div className="p-4 bg-rose-900/30 text-red-900 border border-red-200 rounded-md">
                <strong>Access Denied:</strong> Only Operations and Administrator roles can explicitly write Financial bindings.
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
                    <label className="block text-sm font-medium leading-6 text-slate-100">Policy ID Reference</label>
                    <input
                        type="text"
                        name="policy_id"
                        required
                        disabled={!!policyIdOverride || isEditing}
                        value={formData.policy_id}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-slate-800 font-mono text-xs"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Commission Amount ($)</label>
                    <input
                        type="number"
                        name="amount"
                        required
                        min="0"
                        step="0.01"
                        value={formData.amount}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 font-mono"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Statement Date</label>
                    <input
                        type="date"
                        name="statement_date"
                        required
                        value={formData.statement_date}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-sm font-medium leading-6 text-slate-100">Status</label>
                    <select
                        name="status"
                        required
                        value={formData.status}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-slate-900"
                    >
                        <option value="PENDING">Pending Recognition</option>
                        <option value="PAID">Confirmed Paid (Matched)</option>
                        <option value="REJECTED">Rejected / Chargeback</option>
                    </select>
                </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={mutation.isPending}
                        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-100 shadow-xl ring-1 ring-inset ring-slate-300 hover:bg-slate-800/40 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                )}
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xl hover:bg-blue-900/300 disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    {isEditing ? 'Save Commision File' : 'Log Direct File'}
                </button>
            </div>
        </form>
    );
}
