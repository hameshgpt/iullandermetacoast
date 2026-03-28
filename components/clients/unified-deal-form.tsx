'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import toast from 'react-hot-toast';

export function UnifiedDealForm() {
    const router = useRouter();

    const [clientData, setClientData] = React.useState({
        first_name: '',
        last_name: '',
        phone: '',
        state: '',
        date_of_birth: ''
    });

    const [dealData, setDealData] = React.useState({
        carrier_id: '',
        product_type: 'TERM',
        face_amount: '',
        monthly_premium: '',
        lead_source_id: '',
        paid_today: 'YES',
        scheduled_draft_date: '',
        term_years: '',
        product_variant: ''
    });

    // Fetch Carriers
    const { data: carriersPayload } = useQuery<{ data: any[] }>({
        queryKey: ['public-carriers'],
        queryFn: () => apiClient<any>('/api/public/carriers')
    });
    const carriers = carriersPayload?.data || [];

    // Fetch Dynamic Lead Sources
    const { data: leadSourcesPayload } = useQuery<any>({
        queryKey: ['lead-sources'],
        queryFn: () => apiClient<any[]>('/api/lead-sources')
    });
    const leadSources = leadSourcesPayload?.data || [];

    const mutation = useMutation({
        mutationFn: async () => {
            const clientPayload = { ...clientData, date_of_birth: clientData.date_of_birth || undefined };
            const appPayload = {
                carrier_id: dealData.carrier_id,
                product_type: dealData.product_type,
                face_amount: dealData.face_amount ? Number(dealData.face_amount) : undefined,
                monthly_premium: dealData.monthly_premium ? Number(dealData.monthly_premium) : undefined,
                term_years: dealData.product_type === 'TERM' && dealData.term_years ? Number(dealData.term_years) : undefined,
                product_variant: ['FINAL_EXPENSE', 'WHOLE_LIFE', 'GUARANTEED_ISSUE'].includes(dealData.product_type) && dealData.product_variant ? dealData.product_variant : undefined,
                lead_source_id: dealData.lead_source_id || undefined,
                payment_timing: dealData.paid_today === 'YES' ? 'PAID_TODAY' : 'POST_DATED',
                scheduled_draft_date: dealData.paid_today === 'NO' && dealData.scheduled_draft_date ? dealData.scheduled_draft_date : undefined
            };

            const unifiedPayload = {
                client: clientPayload,
                application: appPayload
            };

            const res = await fetch('/api/deals', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(unifiedPayload)
            });
            
            const dataObj = await res.json();
            if (!res.ok || !dataObj.ok) {
                throw new Error(dataObj.error?.message || 'Failed to submit the client and deal. Database rolled back cleanly.');
            }

            return { clientId: dataObj.data.client.id };
        },
        onSuccess: (data) => {
            toast.success('Client created and deal submitted.');
            // Fire-and-forget: trigger achievement check for celebration animations
            fetch('/api/achievements/check', { method: 'POST' }).catch(() => {});
            router.push(`/clients/${data.clientId}`);
        },
        onError: (err: any) => {
            toast.error(err.message || 'Something went wrong. Please try again.');
        }
    });

    const handleClientChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setClientData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleDealChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        if (name === 'product_type') {
            setDealData(prev => ({
                ...prev,
                [name]: value,
                term_years: value === 'TERM' ? prev.term_years : '',
                product_variant: ['FINAL_EXPENSE', 'WHOLE_LIFE', 'GUARANTEED_ISSUE'].includes(value) ? prev.product_variant : ''
            }));
        } else {
            setDealData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!dealData.carrier_id) {
            toast.error("Please select a carrier.");
            return;
        }
        mutation.mutate();
    };

    const autoAnnual = dealData.monthly_premium ? (Number(dealData.monthly_premium) * 12).toLocaleString('en-US', { style: 'currency', currency: 'USD' }) : '$0.00';
    const monthlyFormatted = dealData.monthly_premium ? Number(dealData.monthly_premium).toLocaleString('en-US', { style: 'currency', currency: 'USD' }) : '$0.00';

    const selectedCarrier = carriers.find((c: any) => c.id === dealData.carrier_id);
    const agencyRate = selectedCarrier?.agency_commission_rate ? Number(selectedCarrier.agency_commission_rate) / 100 : 0;
    const agentSplit = selectedCarrier?.default_agent_commission_rate ? Number(selectedCarrier.default_agent_commission_rate) / 100 : 0;
    const advanceMonths = selectedCarrier?.advanceable_months ? Number(selectedCarrier.advanceable_months) : 0;
    const annualPremiumNum = Number(dealData.monthly_premium || 0) * 12;
    const estCommission = annualPremiumNum * agencyRate * agentSplit * (advanceMonths / 12);

    return (
        <form onSubmit={handleSubmit} className="space-y-8 pb-10">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-4 py-3 px-4" />
            )}

            {/* BLOCK 1: Client Intel */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                    <h2 className="text-lg font-bold text-brand-navy">1. Client Information</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">First Name</label>
                        <input type="text" name="first_name" required value={clientData.first_name} onChange={handleClientChange}
                               className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Last Name</label>
                        <input type="text" name="last_name" required value={clientData.last_name} onChange={handleClientChange}
                               className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Phone</label>
                        <input type="tel" name="phone" required placeholder="(555) 555-5555" value={clientData.phone} onChange={handleClientChange}
                               className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-900">State</label>
                            <input type="text" name="state" required maxLength={2} placeholder="TX" value={clientData.state} onChange={handleClientChange}
                                   className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 uppercase" />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-900">Date of Birth</label>
                            <input type="date" name="date_of_birth" required value={clientData.date_of_birth} onChange={handleClientChange}
                                   className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2" />
                        </div>
                    </div>
                </div>
            </div>

            {/* BLOCK 2: Deal Intel */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-brand-navy">2. Policy Details</h2>
                    </div>
                    <div className="bg-green-500/10 text-green-700 px-3 py-1.5 rounded text-sm font-bold border border-green-500/20">
                        Annual Premium: {autoAnnual}/yr
                    </div>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Carrier</label>
                        <select
                            name="carrier_id"
                            required
                            value={dealData.carrier_id}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                        >
                            <option value="">-- Select Carrier --</option>
                            {carriers.map((c: any) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Product Type</label>
                        <select
                            name="product_type"
                            required
                            value={dealData.product_type}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                        >
                            <option value="TERM">Term</option>
                            <option value="IUL">IUL</option>
                            <option value="WHOLE_LIFE">Whole Life</option>
                            <option value="FINAL_EXPENSE">Final Expense</option>
                            <option value="GUARANTEED_ISSUE">Guaranteed Issue</option>
                        </select>
                    </div>
                    {dealData.product_type === 'TERM' && (
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-900">Term Length (Years)</label>
                            <select
                                name="term_years"
                                required
                                value={dealData.term_years}
                                onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                            >
                                <option value="">-- Select Term --</option>
                                <option value="10">10 Years</option>
                                <option value="15">15 Years</option>
                                <option value="20">20 Years</option>
                                <option value="30">30 Years</option>
                            </select>
                        </div>
                    )}
                    {['FINAL_EXPENSE', 'WHOLE_LIFE', 'GUARANTEED_ISSUE'].includes(dealData.product_type) && (
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-900">Product Variant</label>
                            <select
                                name="product_variant"
                                required
                                value={dealData.product_variant}
                                onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                            >
                                <option value="">-- Select Variant --</option>
                                <option value="STANDARD">Standard</option>
                                <option value="GRADED">Graded</option>
                                <option value="GUARANTEED_ISSUE">Guaranteed Issue</option>
                            </select>
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Face Amount ($)</label>
                        <input type="number" name="face_amount" min="0" step="1000" placeholder="250000" value={dealData.face_amount} onChange={handleDealChange}
                               className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 text-brand-navy font-medium" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Monthly Premium ($)</label>
                        <input type="number" name="monthly_premium" required min="0" step="0.01" placeholder="0.00" value={dealData.monthly_premium} onChange={handleDealChange}
                               className="block w-full rounded-md border-green-500 shadow-sm focus:border-green-600 focus:ring-green-600 sm:text-sm border-2 p-2 bg-green-50 text-green-900 font-bold" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Lead Source</label>
                        <select
                            name="lead_source_id"
                            value={dealData.lead_source_id}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                        >
                            <option value="">-- Select Source --</option>
                            {leadSources.map((ls: any) => (
                                <option key={ls.id} value={ls.id}>{ls.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-900">Paid Today?</label>
                        <select
                            name="paid_today"
                            required
                            value={dealData.paid_today}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                        >
                            <option value="YES">Yes — Paid Today</option>
                            <option value="NO">No — Scheduled Payment</option>
                        </select>
                    </div>
                    {dealData.paid_today === 'NO' && (
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-semibold leading-6 text-slate-900">Scheduled Payment Date</label>
                            <input
                                type="date"
                                name="scheduled_draft_date"
                                required
                                value={dealData.scheduled_draft_date}
                                onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-amber-400 shadow-sm focus:border-amber-500 focus:ring-amber-500 sm:text-sm border-2 p-2 bg-amber-50 text-amber-900 font-medium"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* BLOCK 3: Deal Summary — Live Calculation */}
            {dealData.monthly_premium && Number(dealData.monthly_premium) > 0 && (
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-xl shadow-lg border border-slate-700 overflow-hidden sticky bottom-4 z-10">
                    <div className="px-6 py-4 border-b border-slate-700/50">
                        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest">Deal Summary</h2>
                    </div>
                    <div className="px-6 py-5 grid grid-cols-2 gap-6">
                        <div>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Annual Premium</p>
                            <p className="text-3xl font-extrabold text-white tracking-tight">{autoAnnual}<span className="text-slate-500 text-sm font-medium">/yr</span></p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Est. Commission</p>
                            <p className="text-3xl font-extrabold text-emerald-400 tracking-tight">
                                {estCommission.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center justify-end gap-4 pt-4">
                <button
                    type="button"
                    onClick={() => router.back()}
                    disabled={mutation.isPending}
                    className="rounded-md bg-white px-5 py-2.5 text-sm font-bold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:opacity-50"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex items-center rounded-md bg-green-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-green-500 disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    Submit Deal
                </button>
            </div>
        </form>
    );
}
