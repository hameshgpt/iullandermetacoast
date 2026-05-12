export function ChargebackOverviewCards({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Total Reversals</h3>
                <p className="text-2xl text-red-600">${Number(data.total_reversal_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Total Recovered</h3>
                <p className="text-2xl text-green-600">${Number(data.total_recovered_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Written Off</h3>
                <p className="text-2xl text-gray-600">${Number(data.written_off_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Net Exposure</h3>
                <p className="text-2xl font-bold">${Number(data.outstanding_chargeback_amount || 0).toFixed(2)}</p>
            </div>
        </div>
    );
}
