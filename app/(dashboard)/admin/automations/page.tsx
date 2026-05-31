import * as React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function AdminAutomationsPage() {
    const user = await requireUser();
    if (user.role !== 'ADMIN' && user.role !== 'OPS') {
        redirect('/');
    }

    return (
        <div className="p-8 max-w-6xl mx-auto">
            <h1 className="text-2xl font-bold text-slate-100 mb-2">Automation Rules Engine</h1>
            <p className="text-slate-400 mb-8">Manage globally scoped and organization-scoped event triggers.</p>
            
            <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 p-6 text-center text-slate-400">
                <p>Phase 20 Admin UI functionality will be hydrated in a future iteration.</p>
                <p className="text-sm mt-2">The core REST endpoints are established for API/headless access.</p>
            </div>
        </div>
    );
}
