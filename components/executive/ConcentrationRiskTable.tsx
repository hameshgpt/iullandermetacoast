"use client";
import React from 'react';


export function ConcentrationRiskTable({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="bg-card text-card-foreground rounded-xl border shadow-sm ">
            <div className="p-6"><h3 className="font-semibold leading-none tracking-tight">Concentration Risk</h3></div>
            <div className="p-6 pt-0">
                <div className="grid grid-cols-3 gap-4">
                    <div>
                        <p className="text-sm text-muted-foreground">Top 1 {data.entity_type} Share</p>
                        <p className="text-xl font-bold">{(Number(data.top_1_share || 0)*100).toFixed(1)}%</p>
                    </div>
                    <div>
                        <p className="text-sm text-muted-foreground">Top 5 {data.entity_type} Share</p>
                        <p className="text-xl font-bold">{(Number(data.top_5_share || 0)*100).toFixed(1)}%</p>
                    </div>
                    <div>
                        <p className="text-sm text-muted-foreground">Top 10 {data.entity_type} Share</p>
                        <p className="text-xl font-bold">{(Number(data.top_10_share || 0)*100).toFixed(1)}%</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
