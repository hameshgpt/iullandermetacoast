'use client';

import * as React from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import toast from 'react-hot-toast';
import { getAvailableCarriersForSelect } from '@/lib/helpers/carriers';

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
        
        previous_carrier_id: initialData?.previous_carrier_id || '',
        previous_carrier_raw: initialData?.previous_carrier_raw || '',
        existing_face_amount: initialData?.existing_face_amount || '',
        existing_monthly_premium: initialData?.existing_monthly_premium || '',
    });

    const { data: carriersPayload } = useQuery({
        queryKey: ['public-carriers'],
        queryFn: () => apiClient<any>('/api/carriers-list')
    });
    const carriers = carriersPayload?.data || [];
    
    const otherCarrierId = carriers.find((c: any) => c.name === 'Other')?.id;
    const isOtherSelected = formData.previous_carrier_id && formData.previous_carrier_id === otherCarrierId;

    const interceptCarriers = getAvailableCarriersForSelect(carriers, 'intercept_target', formData.previous_carrier_id);

    const mutation = useMutation({
        mutationFn: (data: typeof formData) => {
            const endpoint = isEditing ? `/api/applications/${initialData.id}` : '/api/applications';
            const method = isEditing ? 'PATCH' : 'POST';
            
            const payload = {
                ...data,
                previous_carrier_id: data.previous_carrier_id || undefined,
                previous_carrier_raw: data.previous_carrier_raw || undefined,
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
        <form onSubmit={handleSubmit} className="space-y-6 pb-4">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-6" compact />
            )}
            
            {/* BLOCK 1: Policy Details */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                    <h2 className="text-lg font-bold text-brand-navy">1. Policy Details</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Product Type</label>
                        <select
                            name="product_type"
                            required
                            value={formData.product_type}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                        >
                            <option value="TERM">Term Life</option>
                            <option value="WHOLE_LIFE">Whole Life</option>
                            <option value="IUL">Indexed Universal Life (IUL)</option>
                            <option value="FINAL_EXPENSE">Final Expense</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Status</label>
                        <select
                            name="status"
                            required
                            value={formData.status}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                        >
                            <option value="STARTED">Started</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="APPROVED">Approved</option>
                            <option value="DECLINED">Declined</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* BLOCK 2: Financials */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                    <h2 className="text-lg font-bold text-brand-navy">2. Financials</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Face Amount ($)</label>
                        <input
                            type="number"
                            name="face_amount"
                            min="0"
                            step="0.01"
                            value={formData.face_amount}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Monthly Premium ($)</label>
                        <input
                            type="number"
                            name="monthly_premium"
                            required
                            min="0"
                            step="0.01"
                            value={formData.monthly_premium}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 bg-brand-navy/5 text-brand-navy font-bold"
                        />
                    </div>
                </div>
            </div>

            {/* BLOCK 3: Prior Coverage Analysis */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-brand-navy">3. Prior Coverage Analysis</h2>
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-800 shadow-xl">Optional</span>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Prior Carrier</label>
                        <select
                            name="previous_carrier_id"
                            value={formData.previous_carrier_id}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                        >
                            <option value="">-- Select Prior Carrier --</option>
                            {interceptCarriers.map((c: any) => (
                                <option key={`prev-carrier-${c.id}`} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    {isOtherSelected && (
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-100">Specify Prior Carrier</label>
                            <input
                                type="text"
                                name="previous_carrier_raw"
                                value={formData.previous_carrier_raw}
                                onChange={handleChange}
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                                placeholder="e.g. Mutual of Omaha"
                            />
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Prior Face Amount ($)</label>
                        <input
                            type="number"
                            name="existing_face_amount"
                            min="0"
                            step="0.01"
                            value={formData.existing_face_amount}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                            placeholder="100000"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Prior Monthly Premium ($)</label>
                        <input
                            type="number"
                            name="existing_monthly_premium"
                            min="0"
                            step="0.01"
                            value={formData.existing_monthly_premium}
                            onChange={handleChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                            placeholder="85.50"
                        />
                    </div>
                </div>
            </div>

            {/* BLOCK 4: Administrative Workflow */}
            {isEditing && (
                <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                    <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                        <h2 className="text-lg font-bold text-brand-navy">4. Administrative Workflow</h2>
                    </div>
                    <div className="p-6">
                        <div className="flex items-start gap-3 bg-slate-800 border border-slate-800 rounded-md p-4 max-w-2xl">
                            <div className="flex h-6 items-center">
                                <input
                                    id="referred_to_underwriting"
                                    name="referred_to_underwriting"
                                    type="checkbox"
                                    checked={formData.referred_to_underwriting}
                                    onChange={handleChange}
                                    className="h-4 w-4 rounded border-slate-700 text-brand-navy focus:ring-brand-navy"
                                />
                            </div>
                            <label htmlFor="referred_to_underwriting" className="text-sm text-slate-300">
                                <span className="font-bold text-slate-100 block">Refer to Underwriting</span>
                                <span className="text-xs text-slate-500 mt-1 block leading-relaxed">Checking this box instantly dispatches system Task creation and logs Underwriting queue assignment securely.</span>
                            </label>
                        </div>
                    </div>
                </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-800 mt-8">
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={mutation.isPending}
                        className="rounded-md bg-slate-900 px-6 py-2.5 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-300 hover:bg-slate-800/40 disabled:opacity-50 hover:text-brand-navy transition-colors"
                    >
                        Cancel
                    </button>
                )}
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex items-center rounded-md bg-brand-navy px-6 py-2.5 text-sm font-bold text-white shadow-xl hover:hover:bg-brand-slate disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    {isEditing ? 'Save Application Changes' : 'Draft Application'}
                </button>
            </div>
        </form>
    );
}
