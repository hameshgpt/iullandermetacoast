"use client";
import React from 'react';


export function ExecutiveOverviewCards({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-card text-card-foreground rounded-xl border shadow-sm"><div className="p-6 "><h3 className="font-semibold leading-none tracking-tight ">Placed Policies</h3></div><div className="p-6 pt-0"><p className="text-2xl font-bold">{data.placed_policies || 0}</p></div></div>
            <div className="bg-card text-card-foreground rounded-xl border shadow-sm"><div className="p-6 "><h3 className="font-semibold leading-none tracking-tight ">Gross Commission</h3></div><div className="p-6 pt-0"><p className="text-2xl font-bold">${Number(data.gross_commission || 0).toLocaleString()}</p></div></div>
            <div className="bg-card text-card-foreground rounded-xl border shadow-sm"><div className="p-6 "><h3 className="font-semibold leading-none tracking-tight ">Net After Chargebacks</h3></div><div className="p-6 pt-0"><p className="text-2xl font-bold">${Number(data.net_after_chargebacks || 0).toLocaleString()}</p></div></div>
            <div className="bg-card text-card-foreground rounded-xl border shadow-sm"><div className="p-6 "><h3 className="font-semibold leading-none tracking-tight ">Persistency (90D)</h3></div><div className="p-6 pt-0"><p className="text-2xl font-bold">{(Number(data.persistency_90 || 0)*100).toFixed(1)}%</p></div></div>
        </div>
    );
}
