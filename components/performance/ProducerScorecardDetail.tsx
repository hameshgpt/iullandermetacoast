export default function ProducerScorecardDetail({ producer }: { producer: any }) {
        if (!producer) return <div>Producer not found</div>;
        
        return (
            <div className="bg-white p-6 border rounded shadow-sm">
                <h2 className="text-2xl font-bold mb-2">{producer.grouping_name} <span className="text-sm font-normal bg-gray-200 px-2 py-1 rounded ml-2">{producer.status}</span></h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6">
                    <div><span className="text-gray-500 text-sm">Placed</span><p className="text-lg">{producer.placed_policies}</p></div>
                    <div><span className="text-gray-500 text-sm">Gross Comm</span><p className="text-lg">${Number(producer.gross_commission).toFixed(2)}</p></div>
                    <div><span className="text-gray-500 text-sm">Persistency 90</span><p className="text-lg">{(producer.persistency_90 * 100).toFixed(1)}%</p></div>
                    <div><span className="text-gray-500 text-sm">CB Reversal Rate</span><p className="text-lg text-red-600">{(producer.chargeback_reversal_rate * 100).toFixed(1)}%</p></div>
                </div>

                <h3 className="font-bold text-lg mb-2">Standards Evaluation</h3>
                <table className="w-full border-collapse border text-sm">
                    <thead>
                        <tr className="bg-gray-50">
                            <th className="p-2 border text-left">Metric</th>
                            <th className="p-2 border text-left">Rule</th>
                            <th className="p-2 border text-left">Actual</th>
                            <th className="p-2 border text-left">Result</th>
                        </tr>
                    </thead>
                    <tbody>
                        {producer.evaluations?.map((e: any) => (
                            <tr key={e.rule_id} className={e.passed ? '' : 'bg-red-50'}>
                                <td className="p-2 border">{e.metric_key}</td>
                                <td className="p-2 border">{e.operator} {e.threshold_value}</td>
                                <td className="p-2 border">{e.actual_value}</td>
                                <td className="p-2 border font-bold">
                                    {e.passed ? <span className="text-green-600">PASS</span> : <span className="text-red-600">FAIL ({e.severity})</span>}
                                </td>
                            </tr>
                        ))}
                        {(!producer.evaluations || producer.evaluations.length === 0) && (
                            <tr><td colSpan={4} className="p-4 text-center">No standards evaluated.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        );
    }