import React from 'react';

export function AttributionSummaryCards({ data }: { data: any }) {
    if (!data) return null;

    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-card text-card-foreground shadow p-6">
                <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Raw Total Spend</h3>
                <p className="text-2xl font-bold mt-2">{formatter.format(data.raw_total_spend || 0)}</p>
                <p className="text-xs text-muted-foreground mt-1">Imported from platform</p>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow p-6">
                <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Allocated Spend</h3>
                <p className="text-2xl font-bold mt-2 text-green-600">{formatter.format(data.allocated_total_spend || 0)}</p>
                <p className="text-xs text-muted-foreground mt-1">Successfully attributed</p>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow p-6">
                <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Unallocated Spend</h3>
                <p className="text-2xl font-bold mt-2 text-red-600">{formatter.format(data.unallocated_total_spend || 0)}</p>
                <p className="text-xs text-muted-foreground mt-1">Pending ops review</p>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow p-6">
                <h3 className="tracking-tight text-sm font-medium text-muted-foreground">CPA Issued</h3>
                <p className="text-2xl font-bold mt-2">{formatter.format(data.cpa_issued || 0)}</p>
                <p className="text-xs text-muted-foreground mt-1">Based on canonical allocations</p>
            </div>
        </div>
    );
}
