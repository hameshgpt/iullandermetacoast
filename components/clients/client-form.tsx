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
            
            // Clean up empty optional fields to prevent Zod validation failures on empty strings
            const payload = { 
                ...data, 
                email: data.email || undefined,
                phone: data.phone || undefined,
                state: data.state || undefined,
                date_of_birth: data.date_of_birth || undefined 
            };
            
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
                    <label className="block text-sm font-medium leading-6 text-slate-100">First Name</label>
                    <input
                        type="text"
                        name="first_name"
                        required
                        value={formData.first_name}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Last Name</label>
                    <input
                        type="text"
                        name="last_name"
                        required
                        value={formData.last_name}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Email Address</label>
                    <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Phone</label>
                    <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">State Code</label>
                    <select
                        name="state"
                        required
                        value={formData.state}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                    >
                        <option value="">-- State --</option>
                        <option value="AL">Alabama (AL)</option><option value="AK">Alaska (AK)</option><option value="AZ">Arizona (AZ)</option><option value="AR">Arkansas (AR)</option><option value="CA">California (CA)</option><option value="CO">Colorado (CO)</option><option value="CT">Connecticut (CT)</option><option value="DE">Delaware (DE)</option><option value="FL">Florida (FL)</option><option value="GA">Georgia (GA)</option><option value="HI">Hawaii (HI)</option><option value="ID">Idaho (ID)</option><option value="IL">Illinois (IL)</option><option value="IN">Indiana (IN)</option><option value="IA">Iowa (IA)</option><option value="KS">Kansas (KS)</option><option value="KY">Kentucky (KY)</option><option value="LA">Louisiana (LA)</option><option value="ME">Maine (ME)</option><option value="MD">Maryland (MD)</option><option value="MA">Massachusetts (MA)</option><option value="MI">Michigan (MI)</option><option value="MN">Minnesota (MN)</option><option value="MS">Mississippi (MS)</option><option value="MO">Missouri (MO)</option><option value="MT">Montana (MT)</option><option value="NE">Nebraska (NE)</option><option value="NV">Nevada (NV)</option><option value="NH">New Hampshire (NH)</option><option value="NJ">New Jersey (NJ)</option><option value="NM">New Mexico (NM)</option><option value="NY">New York (NY)</option><option value="NC">North Carolina (NC)</option><option value="ND">North Dakota (ND)</option><option value="OH">Ohio (OH)</option><option value="OK">Oklahoma (OK)</option><option value="OR">Oregon (OR)</option><option value="PA">Pennsylvania (PA)</option><option value="RI">Rhode Island (RI)</option><option value="SC">South Carolina (SC)</option><option value="SD">South Dakota (SD)</option><option value="TN">Tennessee (TN)</option><option value="TX">Texas (TX)</option><option value="UT">Utah (UT)</option><option value="VT">Vermont (VT)</option><option value="VA">Virginia (VA)</option><option value="WA">Washington (WA)</option><option value="WV">West Virginia (WV)</option><option value="WI">Wisconsin (WI)</option><option value="WY">Wyoming (WY)</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium leading-6 text-slate-100">Date of Birth</label>
                    <input
                        type="date"
                        name="date_of_birth"
                        value={formData.date_of_birth}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100"
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-sm font-medium leading-6 text-slate-100">Status</label>
                    <select
                        name="status"
                        value={formData.status}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                    >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="DECEASED">Deceased</option>
                    </select>
                </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-800 mt-2">
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={mutation.isPending}
                        className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-300 hover:bg-slate-800/40 disabled:opacity-50 hover:text-brand-navy transition-colors"
                    >
                        Cancel
                    </button>
                )}
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex items-center rounded-md bg-brand-navy px-5 py-2 text-sm font-semibold text-white shadow-xl hover:bg-brand-slate disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    {isEditing ? 'Save Changes' : 'Create Client'}
                </button>
            </div>
        </form>
    );
}
