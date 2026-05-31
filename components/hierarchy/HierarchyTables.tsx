'use client';

const formatCurrency = (val: string | number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(val || 0));

export function GenericRollupTable({ data, groupingName, showSpend = true }: { data: any[], groupingName: string, showSpend?: boolean }) {
    if (!data || data.length === 0) return <div className="text-sm text-slate-400">No data available.</div>;

    return (
        <div className="border rounded-lg overflow-x-auto w-full">
            <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-300 uppercase bg-slate-800 border-b">
                    <tr>
                        <th className="px-4 py-3">{groupingName}</th>
                        <th className="px-4 py-3 text-right">Issued</th>
                        <th className="px-4 py-3 text-right">Gross</th>
                        <th className="px-4 py-3 text-right">Paid</th>
                        <th className="px-4 py-3 text-right">Chargeback</th>
                        <th className="px-4 py-3 text-right">Override Gen</th>
                        {showSpend && <th className="px-4 py-3 text-right">Spend</th>}
                        <th className="px-4 py-3 text-right">Unpaid Exp.</th>
                        <th className="px-4 py-3 text-right font-bold">Net (After Spend)</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map((row) => (
                        <tr key={row.grouping_id || 'unknown'} className="bg-slate-900 border-b hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-medium">{row.grouping_name || 'Unknown'}</td>
                            <td className="px-4 py-3 text-right">{row.issued_policies}</td>
                            <td className="px-4 py-3 text-right">{formatCurrency(row.gross_commission)}</td>
                            <td className="px-4 py-3 text-right">{formatCurrency(row.paid_commission)}</td>
                            <td className="px-4 py-3 text-right text-rose-400">{formatCurrency(row.chargeback_amount)}</td>
                            <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(row.override_spread_generated)}</td>
                            {showSpend && <td className="px-4 py-3 text-right">{formatCurrency(row.allocated_ad_spend)}</td>}
                            <td className="px-4 py-3 text-right text-yellow-600">{formatCurrency(row.unpaid_payout_exposure)}</td>
                            <td className="px-4 py-3 text-right font-bold text-green-600">{formatCurrency(row.net_after_chargebacks_and_ad_spend)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function ProducerEconomicsTable({ data }: { data: any[] }) {
    return <GenericRollupTable data={data} groupingName="Producer" />;
}

export function ManagerRollupTable({ data }: { data: any[] }) {
    return <GenericRollupTable data={data} groupingName="Manager" />;
}

export function AgencyRollupTable({ data }: { data: any[] }) {
    return <GenericRollupTable data={data} groupingName="Agency" />;
}

export function CarrierRollupTable({ data }: { data: any[] }) {
    return <GenericRollupTable data={data} groupingName="Carrier" showSpend={false} />;
}

export function OverrideEconomicsTable({ data }: { data: any[] }) {
    return <GenericRollupTable data={data} groupingName="Manager Override Economics" showSpend={false} />;
}

export function ChargebackExposureTable({ data }: { data: any[] }) {
    return <GenericRollupTable data={data} groupingName="Chargeback Exposure" showSpend={false} />;
}
