'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';

interface ApplicationFormProps {
    initialData?: any;
    clientIdOverride?: string;
    onSuccess?: (application: any) => void;
    onCancel?: () => void;
}

export function ApplicationForm({ initialData, clientIdOverride, onSuccess, onCancel }: ApplicationFormProps) {
    const queryClient = useQueryClient();
    const isEditing = !!initialData;

    const [formData, setFormData] = React.useState({
        client_id: initialData?.client_id || clientIdOverride || '',
        product_type: initialData?.product_type || 'TERM_LIFE',
        face_amount: initialData?.face_amount || '',
        premium_amount: initialData?.premium_amount || '',
        status: initialData?.status || 'STARTED',
        referred_to_underwriting: initialData?.referred_to_underwriting || false,
    });

    const mutation = useMutation({
        mutationFn: (data: typeof formData) => {
            const endpoint = isEditing ? `/api/applications/${initialData.id}` : '/api/applications';
            const method = isEditing ? 'PATCH' : 'POST';
            
            const payload = {
                ...data,
                face_amount: data.face_amount ? Number(data.face_amount) : undefined,
                premium_amount: data.premium_amount ? Number(data.premium_amount) : undefined,
            };
            
            return apiClient<any>(endpoint, {
                method,
                body: JSON.stringify(payload)
            });
        },
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.applications.all });
            if (onSuccess) onSuccess(res.data);
        }
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
        setFormData(prev => ({ ...prev, [e.target.name]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate(formData);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-4 py-3 px-4" />
            )}
            
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <label className="block text-sm font-medium leading-6 text-slate-900">Client ID</label>
                    <input
                        type="text"
                        name="client_id"
                        required
                        disabled={!!clientIdOverride || isEditing}
                        value={formData.client_id}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 disabled:bg-slate-50 disabled:text-slate-500 font-mono text-xs"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Product Type</label>
                    <select
                        name="product_type"
                        required
                        value={formData.product_type}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                    >
                        <option value="TERM_LIFE">Term Life</option>
                        <option value="WHOLE_LIFE">Whole Life</option>
                        <option value="IUL">Indexed Universal Life (IUL)</option>
                        <option value="FIANNUITY">Fixed Indexed Annuity</option>
                        <option value="MEDICARE_ADVANTAGE">Medicare Advantage</option>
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
                        <option value="STARTED">Started</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="APPROVED">Approved</option>
                        <option value="DECLINED">Declined</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Face Amount ($)</label>
                    <input
                        type="number"
                        name="face_amount"
                        min="0"
                        step="0.01"
                        value={formData.face_amount}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Prepared Premium ($)</label>
                    <input
                        type="number"
                        name="premium_amount"
                        min="0"
                        step="0.01"
                        value={formData.premium_amount}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                
                {isEditing && (
                    <div className="sm:col-span-2 pt-4 border-t border-slate-200">
                        <div className="flex items-center gap-3">
                            <input
                                id="referred_to_underwriting"
                                name="referred_to_underwriting"
                                type="checkbox"
                                checked={formData.referred_to_underwriting}
                                onChange={handleChange}
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                            />
                            <label htmlFor="referred_to_underwriting" className="text-sm text-slate-700">
                                <span className="font-semibold block">Refer to Underwriting</span>
                                <span className="text-xs text-slate-500">Checking this box instantly dispatches system Task creation and logs Underwriting queue assignment securely.</span>
                            </label>
                        </div>
                    </div>
                )}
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
                    {isEditing ? 'Save Changes' : 'Draft Application'}
                </button>
            </div>
        </form>
    );
}
