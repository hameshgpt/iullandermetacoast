export default function PerformanceOverviewCards({ data }: { data: any }) {
        if (!data) return null;
        return (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Placed Policies</h3>
                    <p className="text-2xl">{data.placed_policies}</p>
                </div>
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Net Commissions</h3>
                    <p className="text-2xl">${Number(data.gross_commission - data.total_reversal_amount + data.total_recovered_amount).toFixed(2)}</p>
                </div>
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Chargeback Reversal Rate</h3>
                    <p className="text-2xl">{(data.chargeback_reversal_rate * 100).toFixed(2)}%</p>
                </div>
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Persistency (90d)</h3>
                    <p className="text-2xl">{(data.persistency_90 * 100).toFixed(2)}%</p>
                </div>
            </div>
        );
    }