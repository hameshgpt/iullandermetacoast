export function ChargebackOverviewCards({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                <h3 className="text-sm font-semibold text-slate-400">Total Reversals</h3>
                <p className="text-2xl text-rose-400 font-mono font-bold">${Number(data.total_reversal_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                <h3 className="text-sm font-semibold text-slate-400">Total Recovered</h3>
                <p className="text-2xl text-emerald-400 font-mono font-bold">${Number(data.total_recovered_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                <h3 className="text-sm font-semibold text-slate-400">Written Off</h3>
                <p className="text-2xl text-slate-400 font-mono font-bold">${Number(data.written_off_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border border-slate-800 rounded-2xl shadow-xl bg-slate-900">
                <h3 className="text-sm font-semibold text-slate-400">Net Exposure</h3>
                <p className="text-2xl font-bold text-amber-300 font-mono">${Number(data.outstanding_chargeback_amount || 0).toFixed(2)}</p>
            </div>
        </div>
    );
}
