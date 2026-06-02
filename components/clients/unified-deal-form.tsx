'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import toast from 'react-hot-toast';
import { getAvailableCarriersForSelect } from '@/lib/helpers/carriers';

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
        product_variant: '',
        policy_number: '',
        effective_date: '',
        previous_carrier_id: '',
        previous_carrier_raw: ''
    });

    // Fetch Carriers
    type CarrierOption = { id: string; name: string; classification?: string; is_active?: boolean; agency_commission_rate?: string | number; default_agent_commission_rate?: string | number; advanceable_months?: string | number };

    const { data: carriers = [] } = useQuery<CarrierOption[], Error>({
        queryKey: ['public-carriers'],
        queryFn: async () => {
            const res = await apiClient<CarrierOption[]>('/api/carriers-list');
            return res.data ?? [];
        }
    });

    // Fetch Dynamic Lead Sources
    const { data: leadSources = [] } = useQuery<any[], Error>({
        queryKey: ['lead-sources'],
        queryFn: async () => {
            const res = await apiClient<any[]>('/api/lead-sources');
            return res.data ?? [];
        }
    });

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
                previous_carrier_id: dealData.previous_carrier_id || undefined,
                previous_carrier_raw: dealData.previous_carrier_raw || undefined,
                payment_timing: dealData.paid_today === 'YES' ? 'PAID_TODAY' : 'POST_DATED',
                scheduled_draft_date: dealData.paid_today === 'NO' && dealData.scheduled_draft_date ? dealData.scheduled_draft_date : undefined
            };

            const policyPayload = {
                policy_number: dealData.policy_number,
                effective_date: dealData.effective_date
            };

            const unifiedPayload = {
                client: clientPayload,
                intake_type: 'SOLD',
                application: appPayload,
                policy: policyPayload
            };

            const res = await fetch('/api/deals', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(unifiedPayload)
            });
            
            const dataObj = await res.json();
            if (!res.ok || !dataObj.ok) {
                let msg = 'Something went wrong while saving the deal. Please try again.';
                if (res.status === 400 || res.status === 403 || res.status === 409) {
                    if (dataObj.error?.message) {
                        msg = dataObj.error.message;
                    } else if (typeof dataObj.error === 'string') {
                        msg = dataObj.error;
                    } else {
                        msg = 'Please check the required fields and ensure data is formatted correctly.';
                    }
                }
                throw new Error(msg);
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

    const handleClientChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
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
    const monthlyFormatted = dealData.monthly_premium ? Number(dealData.monthly_premium).toLocaleString('en-US', { style: 'currency', currency: 'USD' }) : '$0.00';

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
        <form onSubmit={handleSubmit} className="space-y-8 pb-10">
            {mutation.isError && (
                <ErrorState message={mutation.error.message} className="mb-6" compact />
            )}

            {/* BLOCK 1: Client Intel */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                    <h2 className="text-lg font-bold text-brand-navy">1. Client Information</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">First Name</label>
                        <input type="text" name="first_name" required value={clientData.first_name} onChange={handleClientChange}
                               className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Last Name</label>
                        <input type="text" name="last_name" required value={clientData.last_name} onChange={handleClientChange}
                               className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Phone</label>
                        <input type="tel" name="phone" required placeholder="(555) 555-5555" value={clientData.phone} onChange={handleClientChange}
                               className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-100">State</label>
                            <select 
                                name="state" 
                                required 
                                value={clientData.state} 
                                onChange={handleClientChange}
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                            >
                                <option value="">-- State --</option>
                                <option value="AL">Alabama (AL)</option><option value="AK">Alaska (AK)</option><option value="AZ">Arizona (AZ)</option><option value="AR">Arkansas (AR)</option><option value="CA">California (CA)</option><option value="CO">Colorado (CO)</option><option value="CT">Connecticut (CT)</option><option value="DE">Delaware (DE)</option><option value="FL">Florida (FL)</option><option value="GA">Georgia (GA)</option><option value="HI">Hawaii (HI)</option><option value="ID">Idaho (ID)</option><option value="IL">Illinois (IL)</option><option value="IN">Indiana (IN)</option><option value="IA">Iowa (IA)</option><option value="KS">Kansas (KS)</option><option value="KY">Kentucky (KY)</option><option value="LA">Louisiana (LA)</option><option value="ME">Maine (ME)</option><option value="MD">Maryland (MD)</option><option value="MA">Massachusetts (MA)</option><option value="MI">Michigan (MI)</option><option value="MN">Minnesota (MN)</option><option value="MS">Mississippi (MS)</option><option value="MO">Missouri (MO)</option><option value="MT">Montana (MT)</option><option value="NE">Nebraska (NE)</option><option value="NV">Nevada (NV)</option><option value="NH">New Hampshire (NH)</option><option value="NJ">New Jersey (NJ)</option><option value="NM">New Mexico (NM)</option><option value="NY">New York (NY)</option><option value="NC">North Carolina (NC)</option><option value="ND">North Dakota (ND)</option><option value="OH">Ohio (OH)</option><option value="OK">Oklahoma (OK)</option><option value="OR">Oregon (OR)</option><option value="PA">Pennsylvania (PA)</option><option value="RI">Rhode Island (RI)</option><option value="SC">South Carolina (SC)</option><option value="SD">South Dakota (SD)</option><option value="TN">Tennessee (TN)</option><option value="TX">Texas (TX)</option><option value="UT">Utah (UT)</option><option value="VT">Vermont (VT)</option><option value="VA">Virginia (VA)</option><option value="WA">Washington (WA)</option><option value="WV">West Virginia (WV)</option><option value="WI">Wisconsin (WI)</option><option value="WY">Wyoming (WY)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-100">Date of Birth</label>
                            <input type="date" name="date_of_birth" required value={clientData.date_of_birth} onChange={handleClientChange}
                                   className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                        </div>
                    </div>
                </div>
                <div className="p-6 bg-slate-800 border-t border-slate-800">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Previous Carrier <span className="text-rose-400">*</span></label>
                        <select
                            name="previous_carrier_id"
                            required
                            value={dealData.previous_carrier_id}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* BLOCK 2: Policy Details */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                    <h2 className="text-lg font-bold text-brand-navy">2. Policy Details</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Carrier</label>
                        <select
                            name="carrier_id"
                            required
                            value={dealData.carrier_id}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
                            >
                                <option value="">-- Select Variant --</option>
                                <option value="STANDARD">Standard</option>
                                <option value="GRADED">Graded</option>
                                <option value="GUARANTEED_ISSUE">Guaranteed Issue</option>
                            </select>
                        </div>
                    )}
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-800 mt-2">
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-100">Policy Number <span className="text-rose-400">*</span></label>
                            <input type="text" name="policy_number" required placeholder="Required" value={dealData.policy_number} onChange={handleDealChange}
                                   className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold leading-6 text-slate-100">Effective Date <span className="text-rose-400">*</span></label>
                            <input type="date" name="effective_date" required value={dealData.effective_date} onChange={handleDealChange}
                                   className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                        </div>
                    </div>
                </div>
            </div>

            {/* BLOCK 3: Financials */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                    <h2 className="text-lg font-bold text-brand-navy">3. Financials</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Face Amount ($)</label>
                        <input type="number" name="face_amount" min="0" step="1" placeholder="250000" value={dealData.face_amount} onChange={handleDealChange}
                               className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-950/60 placeholder:text-slate-500" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Monthly Premium ($)</label>
                        <input type="number" name="monthly_premium" required min="0" step="0.01" placeholder="0.00" value={dealData.monthly_premium} onChange={handleDealChange}
                               className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 bg-slate-950/60 text-emerald-300 font-bold placeholder:text-slate-500" />
                    </div>
                </div>
            </div>

            {/* BLOCK 4: Administrative & Payment */}
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-6 py-4 border-b border-slate-800">
                    <h2 className="text-lg font-bold text-brand-navy">4. Administrative & Payment</h2>
                </div>
                <div className="p-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-semibold leading-6 text-slate-100">Lead Source</label>
                        <select
                            name="lead_source_id"
                            value={dealData.lead_source_id}
                            onChange={handleDealChange}
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                            className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 text-slate-100 bg-slate-900"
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
                                className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-emerald-500 focus:ring-emerald-500/20 sm:text-sm border px-3 py-2 bg-slate-950/60 text-slate-100 font-semibold"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Informational Earnings Summary */}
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

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-800 mt-8">
                <button
                    type="button"
                    onClick={() => router.back()}
                    disabled={mutation.isPending}
                    className="rounded-md bg-slate-900 px-6 py-2.5 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-300 hover:bg-slate-800/40 disabled:opacity-50 hover:text-brand-navy transition-colors"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="inline-flex items-center rounded-md bg-brand-navy px-6 py-2.5 text-sm font-bold text-white shadow-xl hover:hover:bg-brand-slate disabled:opacity-50 transition-colors"
                >
                    {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    Add Client & Policy
                </button>
            </div>
        </form>
    );
}
