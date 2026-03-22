'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import toast from 'react-hot-toast';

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
        carrier_id: initialData?.carrier_id || '',
        product_type: initialData?.product_type || 'TERM',
        face_amount: initialData?.face_amount || '',
        monthly_premium: initialData?.monthly_premium || '',
        status: initialData?.status || 'STARTED',
        payment_timing: initialData?.payment_timing || 'PAID_TODAY',
        scheduled_draft_date: initialData?.scheduled_draft_date || '',
        referred_to_underwriting: initialData?.referred_to_underwriting || false,
        
        existing_carrier_name: initialData?.existing_carrier_name || '',
        existing_face_amount: initialData?.existing_face_amount || '',
        existing_monthly_premium: initialData?.existing_monthly_premium || '',
    });

    const mutation = useMutation({
        mutationFn: (data: typeof formData) => {
            const endpoint = isEditing ? `/api/applications/${initialData.id}` : '/api/applications';
            const method = isEditing ? 'PATCH' : 'POST';
            
            const payload = {
                ...data,
                face_amount: data.face_amount ? Number(data.face_amount) : undefined,
                monthly_premium: data.monthly_premium ? Number(data.monthly_premium) : undefined,
                existing_face_amount: data.existing_face_amount ? Number(data.existing_face_amount) : undefined,
                existing_monthly_premium: data.existing_monthly_premium ? Number(data.existing_monthly_premium) : undefined,
            };
            
            return apiClient<any>(endpoint, {
                method,
                body: JSON.stringify(payload)
            });
        },
        onSuccess: (res) => {
            toast.success('Application created successfully.');
            queryClient.invalidateQueries({ queryKey: queryKeys.applications.all });
            if (onSuccess) onSuccess(res.data);
        },
        onError: (err: any) => {
            toast.error(err.message || 'Failed to save application. Please try again.');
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
                {/* 
                  * CLIENT ID input was explicitly removed per Phase 19 directive.
                  * We rely strictly on the invisible context hydration (formData.client_id)
                  * enforced by the parent page and validated by the backend.
                  */}
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Product Type</label>
                    <select
                        name="product_type"
                        required
                        value={formData.product_type}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                    >
                        <option value="TERM">Term Life</option>
                        <option value="WHOLE_LIFE">Whole Life</option>
                        <option value="IUL">Indexed Universal Life (IUL)</option>
                        <option value="FINAL_EXPENSE">Final Expense</option>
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
                    <label className="block text-sm font-medium leading-6 text-slate-900">Monthly Premium ($)</label>
                    <input
                        type="number"
                        name="monthly_premium"
                        required
                        min="0"
                        step="0.01"
                        value={formData.monthly_premium}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
            </div>

            <div className="pt-6 border-t border-slate-200">
                <h3 className="text-base font-semibold leading-6 text-slate-900">Existing Coverage (Optional)</h3>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">Log prior coverage data to unlock Before/After comparisons isolating genuine agent upgrade effectiveness natively.</p>
                <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3">
                    <div>
                        <label className="block text-sm font-medium leading-6 text-slate-900">Prior Carrier</label>
                        <input
                            type="text"
                            name="existing_carrier_name"
                            value={formData.existing_carrier_name}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                            placeholder="e.g. Mutual of Omaha"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium leading-6 text-slate-900">Prior Face Amount ($)</label>
                        <input
                            type="number"
                            name="existing_face_amount"
                            min="0"
                            step="0.01"
                            value={formData.existing_face_amount}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                            placeholder="100000"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium leading-6 text-slate-900">Prior Monthly Premium ($)</label>
                        <input
                            type="number"
                            name="existing_monthly_premium"
                            min="0"
                            step="0.01"
                            value={formData.existing_monthly_premium}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                            placeholder="85.50"
                        />
                    </div>
                </div>
            </div>

            <div className="space-y-4">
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
