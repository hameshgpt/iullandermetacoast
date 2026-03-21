'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';

interface ClientFormProps {
    initialData?: any;
    onSuccess?: (client: any) => void;
    onCancel?: () => void;
}

export function ClientForm({ initialData, onSuccess, onCancel }: ClientFormProps) {
    const queryClient = useQueryClient();
    const isEditing = !!initialData;

    const [formData, setFormData] = React.useState({
        first_name: initialData?.first_name || '',
        last_name: initialData?.last_name || '',
        email: initialData?.email || '',
        phone: initialData?.phone || '',
        state: initialData?.state || '',
        date_of_birth: initialData?.date_of_birth ? new Date(initialData.date_of_birth).toISOString().split('T')[0] : '',
        status: initialData?.status || 'ACTIVE',
    });

    const mutation = useMutation({
        mutationFn: (data: typeof formData) => {
            const endpoint = isEditing ? `/api/clients/${initialData.id}` : '/api/clients';
            const method = isEditing ? 'PATCH' : 'POST';
            
            // Clean up empty DOB to avoid invalid mapping securely natively
            const payload = { ...data, date_of_birth: data.date_of_birth || undefined };
            
            return apiClient<any>(endpoint, {
                method,
                body: JSON.stringify(payload)
            });
        },
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.clients.all });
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

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-4 py-3 px-4" />
            )}
            
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">First Name</label>
                    <input
                        type="text"
                        name="first_name"
                        required
                        value={formData.first_name}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Last Name</label>
                    <input
                        type="text"
                        name="last_name"
                        required
                        value={formData.last_name}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Email Address</label>
                    <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Phone</label>
                    <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">State Code</label>
                    <input
                        type="text"
                        name="state"
                        maxLength={2}
                        placeholder="e.g. TX"
                        value={formData.state}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 uppercase"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-900">Date of Birth</label>
                    <input
                        type="date"
                        name="date_of_birth"
                        value={formData.date_of_birth}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-sm font-medium leading-6 text-slate-900">Status</label>
                    <select
                        name="status"
                        value={formData.status}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                    >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="DECEASED">Deceased</option>
                    </select>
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
                    {isEditing ? 'Save Changes' : 'Create Client'}
                </button>
            </div>
        </form>
    );
}
