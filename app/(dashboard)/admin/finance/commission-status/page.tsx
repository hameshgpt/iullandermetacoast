import React from 'react';
import { CommissionStatusTable } from '@/components/finance/CommissionStatusTable';

export default function AdminCommissionStatusQueue() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Commission Status Queue</h1>
                <p className="text-sm text-slate-500 mt-1">Manage manual commission status updates</p>
            </div>
            
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                <CommissionStatusTable />
            </div>
        </div>
    );
}