export default function PerformanceFilters({ windowType, setWindowType }: { windowType: string, setWindowType: (v: string) => void }) {
        return (
            <div className="flex gap-2 items-center mb-4">
                <label className="font-semibold text-sm">Time Window:</label>
                <select className="border p-2 rounded text-sm" value={windowType} onChange={e => setWindowType(e.target.value)}>
                    <option value="MTD">Month to Date</option>
                    <option value="LAST_30D">Last 30 Days</option>
                    <option value="LAST_60D">Last 60 Days</option>
                    <option value="LAST_90D">Last 90 Days</option>
                </select>
            </div>
        );
    }