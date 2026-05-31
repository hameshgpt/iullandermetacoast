import React from 'react';

const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function BaseAttributionTable({ data, title, columns, renderRow }: any) {
    return (
        <div className="rounded-xl border bg-card text-card-foreground shadow overflow-hidden">
            <div className="p-6 pb-4 border-b">
                <h3 className="font-semibold leading-none tracking-tight">{title}</h3>
            </div>
            <div className="w-full overflow-auto">
                <table className="w-full text-sm">
                    <thead className="bg-slate-800 border-b">
                        <tr>
                            {columns.map((c: string, i: number) => (
                                <th key={i} className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">{c}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {(!data || data.length === 0) ? (
                            <tr><td colSpan={columns.length} className="p-4 text-center text-muted-foreground">No data available</td></tr>
                        ) : data.map(renderRow)}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function AgentAttributionTable({ data }: { data: any[] }) {
    return <BaseAttributionTable 
        title="Agent Attribution" 
        columns={['Agent', 'Allocated Spend', 'Attributed Issued', 'CPA Issued']} 
        data={data}
        renderRow={(row: any) => (
            <tr key={row.grouping_id} className="border-b transition-colors hover:bg-muted/50">
                <td className="p-4 align-middle font-medium">{row.grouping_name || 'Unassigned'}</td>
                <td className="p-4 align-middle">{formatter.format(row.allocated_total_spend)}</td>
                <td className="p-4 align-middle">{row.attributed_issued_policies}</td>
                <td className="p-4 align-middle">{formatter.format(row.cpa_issued)}</td>
            </tr>
        )}
    />;
}

export function ManagerAttributionTable({ data }: { data: any[] }) {
    return <BaseAttributionTable 
        title="Manager Rollup (Downline)" 
        columns={['Manager', 'Allocated Spend', 'Attributed Issued', 'CPA Issued']} 
        data={data}
        renderRow={(row: any) => (
            <tr key={row.grouping_id} className="border-b transition-colors hover:bg-muted/50">
                <td className="p-4 align-middle font-medium">{row.grouping_name || 'Direct'}</td>
                <td className="p-4 align-middle">{formatter.format(row.allocated_total_spend)}</td>
                <td className="p-4 align-middle">{row.attributed_issued_policies}</td>
                <td className="p-4 align-middle">{formatter.format(row.cpa_issued)}</td>
            </tr>
        )}
    />;
}

export function AgencyAttributionTable({ data }: { data: any[] }) {
    return <BaseAttributionTable 
        title="Agency Rollup" 
        columns={['Agency', 'Allocated Spend', 'Attributed Issued', 'CPA Issued']} 
        data={data}
        renderRow={(row: any) => (
            <tr key={row.grouping_id} className="border-b transition-colors hover:bg-muted/50">
                <td className="p-4 align-middle font-medium">{row.grouping_name || 'Independent'}</td>
                <td className="p-4 align-middle">{formatter.format(row.allocated_total_spend)}</td>
                <td className="p-4 align-middle">{row.attributed_issued_policies}</td>
                <td className="p-4 align-middle">{formatter.format(row.cpa_issued)}</td>
            </tr>
        )}
    />;
}

export function SpendBatchTable({ data }: { data: any[] }) {
    return <BaseAttributionTable 
        title="Spend Import Batches" 
        columns={['Date', 'Batch Name', 'Status', 'Raw Total', 'Unallocated']} 
        data={data}
        renderRow={(row: any) => (
            <tr key={row.id} className="border-b transition-colors hover:bg-muted/50">
                <td className="p-4 align-middle text-muted-foreground">{new Date(row.imported_at).toLocaleDateString()}</td>
                <td className="p-4 align-middle font-medium">{row.batch_name}</td>
                <td className="p-4 align-middle">{row.status}</td>
                <td className="p-4 align-middle">{formatter.format(row.raw_total_spend)}</td>
                <td className="p-4 align-middle text-red-600">{formatter.format(row.unallocated_total_spend)}</td>
            </tr>
        )}
    />;
}

export function UnallocatedSpendTable({ data }: { data: any[] }) {
    return <BaseAttributionTable 
        title="Unallocated Spend Queue" 
        columns={['Date', 'Platform', 'Campaign', 'Unallocated Amount']} 
        data={data}
        renderRow={(row: any) => (
            <tr key={row.id} className="border-b transition-colors hover:bg-muted/50">
                <td className="p-4 align-middle">{new Date(row.spend_date).toLocaleDateString()}</td>
                <td className="p-4 align-middle">{row.source_platform}</td>
                <td className="p-4 align-middle">{row.campaign_name || row.source_campaign_id}</td>
                <td className="p-4 align-middle text-red-600 font-bold">{formatter.format(row.unallocated_amount)}</td>
            </tr>
        )}
    />;
}

export function AmbiguousSpendTable({ data }: { data: any[] }) {
    return <BaseAttributionTable 
        title="Ambiguous Spend Queue" 
        columns={['Date', 'Batch', 'Platform', 'Campaign', 'Spend Amount']} 
        data={data}
        renderRow={(row: any) => (
            <tr key={row.id} className="border-b transition-colors hover:bg-muted/50 bg-orange-900/30/30">
                <td className="p-4 align-middle text-muted-foreground">{new Date(row.spend_date).toLocaleDateString()}</td>
                <td className="p-4 align-middle">{row.batch_name}</td>
                <td className="p-4 align-middle">{row.source_platform}</td>
                <td className="p-4 align-middle">{row.campaign_name || row.source_campaign_id}</td>
                <td className="p-4 align-middle text-orange-600 font-bold">{formatter.format(row.spend_amount)}</td>
            </tr>
        )}
    />;
}
