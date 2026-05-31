import React from 'react';
import { CommissionStatusTable } from '@/components/finance/CommissionStatusTable';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';

export default function AdminCommissionStatusQueue() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <BreadcrumbBack href="/admin/payroll" label="Back to Payroll" />

            <div>
                <h1 className="text-2xl font-bold text-slate-100">Commission Status Queue</h1>
                <p className="text-sm text-slate-400 mt-1">Manage manual commission status updates</p>
            </div>
            
            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                <CommissionStatusTable />
            </div>
        </div>
    );
}