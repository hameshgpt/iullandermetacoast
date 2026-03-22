'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { EntityHeader } from '@/components/ui/entity-header';
import { ApplicationForm } from '@/components/applications/application-form';
import { FileText } from 'lucide-react';
import Link from 'next/link';

export default function NewApplicationPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const clientId = searchParams.get('clientId');

    if (!clientId) {
        return (
            <div className="w-full h-[60vh] flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-16 h-16 bg-brand-navy rounded-xl flex items-center justify-center text-white mb-2 shadow-sm border border-brand-slate">
                    <FileText className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900">Application Context Required</h2>
                <p className="text-slate-500 max-w-sm">Applications must be created directly from a Client Profile to ensure proper contextual binding and avoid manual UUID entries.</p>
                <Link href="/clients" className="mt-4 px-4 py-2 bg-brand-navy text-white text-sm font-semibold rounded-md shadow-sm border border-brand-slate hover:bg-brand-slate transition-colors">
                    Go to Clients
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full max-w-4xl mx-auto space-y-6">
            <EntityHeader 
                title="Draft New Application" 
                subtitle="Initialize a new policy application from an existing client profile."
                backHref={clientId ? `/clients/${clientId}` : "/applications"}
                backLabel={clientId ? "Back to Client" : "Back to Workflow"}
            />

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8">
                <ApplicationForm 
                    clientIdOverride={clientId || undefined}
                    onSuccess={(a) => {
                        router.push(`/applications/${a.id}`);
                    }} 
                    onCancel={() => {
                        if (clientId) {
                            router.push(`/clients/${clientId}`);
                        } else {
                            router.push('/applications');
                        }
                    }} 
                />
            </div>
        </div>
    );
}
