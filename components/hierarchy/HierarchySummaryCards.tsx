'use client';

export function HierarchySummaryCards({ data }: { data: any }) {
    if (!data) return null;

    const formatCurrency = (val: string | number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(val || 0));

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
                    <h3 className="tracking-tight text-sm font-medium">Gross Commission</h3>
                </div>
                <div className="p-6 pt-0">
                    <div className="text-2xl font-bold">{formatCurrency(data.gross_commission)}</div>
                    <p className="text-xs text-muted-foreground">Issued: {data.issued_policies}</p>
                </div>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
                    <h3 className="tracking-tight text-sm font-medium">Chargebacks</h3>
                </div>
                <div className="p-6 pt-0">
                    <div className="text-2xl font-bold text-red-600">{formatCurrency(data.chargeback_amount)}</div>
                    <p className="text-xs text-muted-foreground">Early Lapses: {data.early_lapse_count}</p>
                </div>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
                    <h3 className="tracking-tight text-sm font-medium">Allocated Spend</h3>
                </div>
                <div className="p-6 pt-0">
                    <div className="text-2xl font-bold">{formatCurrency(data.allocated_ad_spend)}</div>
                    <p className="text-xs text-muted-foreground">CPA (Issued): {formatCurrency(data.cpa_issued)}</p>
                </div>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
                    <h3 className="tracking-tight text-sm font-medium">Net Profit (After Spend)</h3>
                </div>
                <div className="p-6 pt-0">
                    <div className="text-2xl font-bold text-green-600">{formatCurrency(data.net_after_chargebacks_and_ad_spend)}</div>
                    <p className="text-xs text-muted-foreground">Net (Pre-Spend): {formatCurrency(data.net_after_chargebacks)}</p>
                </div>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
                    <h3 className="tracking-tight text-sm font-medium">Override Spread Generated</h3>
                </div>
                <div className="p-6 pt-0">
                    <div className="text-2xl font-bold text-blue-600">{formatCurrency(data.override_spread_generated)}</div>
                </div>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
                    <h3 className="tracking-tight text-sm font-medium">Unpaid Payout Exposure</h3>
                </div>
                <div className="p-6 pt-0">
                    <div className="text-2xl font-bold text-yellow-600">{formatCurrency(data.unpaid_payout_exposure)}</div>
                </div>
            </div>
        </div>
    );
}
