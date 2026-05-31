import React from 'react';
import Link from 'next/link';
import { CommissionStatusTable } from '@/components/finance/CommissionStatusTable';
import { ArrowLeft } from 'lucide-react';

export default function AdminCommissionStatusQueue() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div>
                <div className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                    <Link href="/admin/payroll" className="text-brand-accent hover:underline">Payroll</Link>
                    <span>/</span>
                    <span className="text-slate-700">Commission Status</span>
                </div>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Commission Status Queue</h1>
                        <p className="text-sm text-slate-500 mt-1">Manage manual commission status updates</p>
                    </div>
                    <Link
                        href="/admin/payroll"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Payroll
                    </Link>
                </div>
            </div>
            
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                <CommissionStatusTable />
            </div>
        </div>
    );
}