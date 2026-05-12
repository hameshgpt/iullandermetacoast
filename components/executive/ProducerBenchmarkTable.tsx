"use client";
import React from 'react';



export function ProducerBenchmarkTable({ data, title = "Producer Benchmark Table" }: { data: any[], title?: string }) {
    if (!data || data.length === 0) return <div className="bg-card text-card-foreground rounded-xl border shadow-sm"><div className="p-6"><h3 className="font-semibold leading-none tracking-tight">{title}</h3></div><div className="p-6 pt-0">No data available.</div></div>;
    
    // Quick heuristic for object keys
    const keys = Object.keys(data[0] || {}).filter(k => !k.includes('id') && k !== 'created_at');

    return (
        <div className="bg-card text-card-foreground rounded-xl border shadow-sm ">
            <div className="p-6">
                <h3 className="font-semibold leading-none tracking-tight">{title}</h3>
            </div>
            <div className="p-6 pt-0 ">
                <table className="w-full text-sm text-left">
                    <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                        <tr className="border-b border-border/50 hover:bg-muted/30">
                            {keys.map(k => <th key={k} className="px-4 py-3 font-medium ">{k.replace(/_/g, ' ').toUpperCase()}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((row, i) => (
                            <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                                {keys.map(k => (
                                    <td key={k} className="px-4 py-3 ">
                                        {typeof row[k] === 'number' ? row[k].toLocaleString() : String(row[k] || '-')}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
