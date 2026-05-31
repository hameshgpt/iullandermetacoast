'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import toast from 'react-hot-toast';
import { getAvailableCarriersForSelect } from '@/lib/helpers/carriers';

interface AddPolicyFormProps {
    clientId: string;
    onSuccess?: () => void;
    onCancel?: () => void;
}

export function AddPolicyForm({ clientId, onSuccess, onCancel }: AddPolicyFormProps) {
    const queryClient = useQueryClient();

    const [dealData, setDealData] = React.useState({
        carrier_id: '',
        product_type: 'TERM',
        face_amount: '',
        monthly_premium: '',
        lead_source_id: '',
        paid_today: 'YES',
        scheduled_draft_date: '',
        term_years: '',
        product_variant: '',
        policy_number: '',
        effective_date: '',
        previous_carrier_id: '',
        previous_carrier_raw: '',
        existing_policy_number: ''
    });

    // Fetch Carriers
    const { data: carriersPayload } = useQuery({
        queryKey: ['public-carriers'],
        queryFn: () => apiClient<any>('/api/carriers-list')
    });
    const carriers = carriersPayload?.data || [];

    // Fetch Dynamic Lead Sources
    const { data: leadSourcesPayload } = useQuery({
        queryKey: ['lead-sources'],
        queryFn: () => apiClient<any[]>('/api/lead-sources')
    });
    const leadSources = leadSourcesPayload?.data || [];

    const mutation = useMutation({
        mutationFn: async () => {
            const appPayload = {
                carrier_id: dealData.carrier_id,
                product_type: dealData.product_type,
                face_amount: dealData.face_amount ? Number(dealData.face_amount) : undefined,
                monthly_premium: dealData.monthly_premium ? Number(dealData.monthly_premium) : undefined,
                term_years: dealData.product_type === 'TERM' && dealData.term_years ? Number(dealData.term_years) : undefined,
                product_variant: ['FINAL_EXPENSE', 'WHOLE_LIFE', 'GUARANTEED_ISSUE'].includes(dealData.product_type) && dealData.product_variant ? dealData.product_variant : undefined,
                lead_source_id: dealData.lead_source_id || undefined,
                previous_carrier_id: dealData.previous_carrier_id || undefined,
                previous_carrier_raw: dealData.previous_carrier_raw || undefined,
                existing_policy_number: dealData.existing_policy_number || undefined,
                payment_timing: dealData.paid_today === 'YES' ? 'PAID_TODAY' : 'POST_DATED',
                scheduled_draft_date: dealData.paid_today === 'NO' && dealData.scheduled_draft_date ? dealData.scheduled_draft_date : undefined
            };

            const policyPayload = {
                policy_number: dealData.policy_number || undefined,
                effective_date: dealData.effective_date || undefined
            };

            const unifiedPayload = {
                client_id: clientId,
                application: appPayload,
                policy: policyPayload
            };

            const res = await fetch('/api/deals/sold', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(unifiedPayload)
            });
            
            const dataObj = await res.json();
            if (!res.ok || !dataObj.ok) {
                throw new Error(dataObj.error?.message || 'Failed to submit the policy.');
            }

            return dataObj.data;
        },
        onSuccess: () => {
            toast.success('Policy logged successfully.');
            fetch('/api/achievements/check', { method: 'POST' }).catch(() => {});
            queryClient.invalidateQueries({ queryKey: queryKeys.policies.all });
            queryClient.invalidateQueries({ queryKey: queryKeys.applications.all });
            queryClient.invalidateQueries({ queryKey: queryKeys.commissions.all });
            if (onSuccess) onSuccess();
        },
        onError: (err: any) => {
            toast.error(err.message || 'Something went wrong. Please try again.');
        }
    });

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
        if (!dealData.previous_carrier_id) {
            toast.error("Please select a previous carrier.");
            return;
        }
        const otherCarrierId = carriers.find((c: any) => c.name === 'Other')?.id;
        if (dealData.previous_carrier_id === otherCarrierId && !dealData.previous_carrier_raw) {
            toast.error("Please specify the previous carrier.");
            return;
        }
        mutation.mutate();
    };

    const autoAnnual = dealData.monthly_premium ? (Number(dealData.monthly_premium) * 12).toLocaleString('en-US', { style: 'currency', currency: 'USD' }) : '$0.00';
    const selectedCarrier = carriers.find((c: any) => c.id === dealData.carrier_id);
    const agencyRate = selectedCarrier?.agency_commission_rate ? Number(selectedCarrier.agency_commission_rate) / 100 : 0;
    const agentSplit = selectedCarrier?.default_agent_commission_rate ? Number(selectedCarrier.default_agent_commission_rate) / 100 : 0;
    const advanceMonths = selectedCarrier?.advanceable_months ? Number(selectedCarrier.advanceable_months) : 0;
    const annualPremiumNum = Number(dealData.monthly_premium || 0) * 12;
    const estCommission = annualPremiumNum * agencyRate * agentSplit * (advanceMonths / 12);

    const otherCarrierId = carriers.find((c: any) => c.name === 'Other')?.id;
    const isOtherSelected = dealData.previous_carrier_id && dealData.previous_carrier_id === otherCarrierId;

    const writingCarriers = getAvailableCarriersForSelect(carriers, 'agency_writing', dealData.carrier_id);
    const interceptCarriers = getAvailableCarriersForSelect(carriers, 'intercept_target', dealData.previous_carrier_id);

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-4" compact />
            )}

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                    <label className="block text-sm font-semibold leading-6 text-slate-100">Carrier</label>
                    <select
                        name="carrier_id"
                        required
                        value={dealData.carrier_id}
                        onChange={handleDealChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                    >
                        <option value="">-- Select Carrier --</option>
                        {writingCarriers.map((c: any) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-semibold leading-6 text-slate-100">Product Type</label>
                    <select
                        name="product_type"
                        required
                        value={dealData.product_type}
                        onChange={handleDealChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Term Length (Years)</label>
                        <select
                            name="term_years"
                            required
                            value={dealData.term_years}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Product Variant</label>
                        <select
                            name="product_variant"
                            required
                            value={dealData.product_variant}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                        >
                            <option value="">-- Select Variant --</option>
                            <option value="STANDARD">Standard</option>
                            <option value="GRADED">Graded</option>
                            <option value="GUARANTEED_ISSUE">Guaranteed Issue</option>
                        </select>
                    </div>
                )}
                
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 pb-2 border-slate-800">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Previous Carrier <span className="text-rose-400">*</span></label>
                        <select
                            name="previous_carrier_id"
                            required
                            value={dealData.previous_carrier_id}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                        >
                            <option value="">-- Select Previous Carrier --</option>
                            {interceptCarriers.map((c: any) => (
                                <option key={`prev-carrier-${c.id}`} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    {isOtherSelected && (
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-100">Specify Previous Carrier <span className="text-rose-400">*</span></label>
                            <input
                                type="text"
                                name="previous_carrier_raw"
                                required
                                placeholder="Enter carrier name"
                                value={dealData.previous_carrier_raw}
                                onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                            />
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Previous Policy Number <span className="text-rose-400">*</span></label>
                        <input type="text" name="existing_policy_number" required placeholder="Number of previous policy" value={dealData.existing_policy_number} onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Policy Number <span className="text-rose-400">*</span></label>
                        <input type="text" name="policy_number" required placeholder="Enter active policy number" value={dealData.policy_number} onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Effective Date <span className="text-rose-400">*</span></label>
                        <input type="date" name="effective_date" required value={dealData.effective_date} onChange={handleDealChange}
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100" />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-semibold leading-6 text-slate-100">Face Amount ($)</label>
                    <input type="number" name="face_amount" min="0" step="1" placeholder="250000" value={dealData.face_amount} onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100" />
                </div>
                <div>
                    <label className="block text-sm font-semibold leading-6 text-slate-100">Monthly Premium ($)</label>
                    <input type="number" name="monthly_premium" required min="0" step="0.01" placeholder="0.00" value={dealData.monthly_premium} onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 bg-brand-navy/5 text-brand-navy font-bold" />
                </div>

                <div>
                    <label className="block text-sm font-semibold leading-6 text-slate-100">Lead Source</label>
                    <select
                        name="lead_source_id"
                        value={dealData.lead_source_id}
                        onChange={handleDealChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                    >
                        <option value="">-- Select Source --</option>
                        {leadSources.map((ls: any) => (
                            <option key={ls.id} value={ls.id}>{ls.name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-semibold leading-6 text-slate-100">Paid Today?</label>
                    <select
                        name="paid_today"
                        required
                        value={dealData.paid_today}
                        onChange={handleDealChange}
                        className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                    >
                        <option value="YES">Yes — Paid Today</option>
                        <option value="NO">No — Scheduled Payment</option>
                    </select>
                </div>
                {dealData.paid_today === 'NO' && (
                    <div className="sm:col-span-2">
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Scheduled Payment Date</label>
                        <input
                            type="date"
                            name="scheduled_draft_date"
                            required
                            value={dealData.scheduled_draft_date}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-brand-navy font-semibold"
                        />
                    </div>
                )}
            </div>

            {dealData.monthly_premium && Number(dealData.monthly_premium) > 0 && (
                <div className={`rounded-xl border overflow-hidden mb-6 bg-emerald-900/30/50 border-emerald-800/50`}>
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h3 className="text-sm font-bold text-emerald-800">
                                My Estimated Commission
                            </h3>
                            <p className="text-xs mt-0.5 text-emerald-400">
                                Pending Verification when Sold
                            </p>
                        </div>
                        <div className="flex items-center gap-6">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/70">Annual Premium</p>
                                <p className="text-lg font-bold text-emerald-800">{autoAnnual}</p>
                            </div>
                            <div className="border-l pl-6 border-emerald-200">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/70">My Est. Comm.</p>
                                <p className="text-lg font-bold text-emerald-400">
                                    {estCommission.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-800">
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
                    className="inline-flex items-center rounded-md bg-brand-navy px-5 py-2 text-sm font-bold text-white shadow-xl hover:hover:bg-brand-slate disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    Log Additional Policy
                </button>
            </div>
        </form>
    );
}
