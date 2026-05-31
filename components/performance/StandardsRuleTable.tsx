export default function StandardsRuleTable({ standards }: { standards: any[] }) {
        return (
            <div>
                {standards.map(set => (
                    <div key={set.id} className="mb-6 p-4 border rounded">
                        <h3 className="font-bold mb-2">{set.name} ({set.scope_type})</h3>
                        <table className="w-full border-collapse border text-sm">
                            <thead>
                                <tr className="bg-slate-800">
                                    <th className="p-2 border text-left">Metric</th>
                                    <th className="p-2 border text-left">Operator</th>
                                    <th className="p-2 border text-left">Threshold</th>
                                    <th className="p-2 border text-left">Severity</th>
                                </tr>
                            </thead>
                            <tbody>
                                {set.rules?.map((r: any) => (
                                    <tr key={r.id}>
                                        <td className="p-2 border">{r.metric_key}</td>
                                        <td className="p-2 border">{r.operator}</td>
                                        <td className="p-2 border">{r.threshold_value}</td>
                                        <td className="p-2 border">{r.severity}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ))}
            </div>
        );
    }