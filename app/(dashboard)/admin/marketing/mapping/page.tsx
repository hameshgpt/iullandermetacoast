'use client';

import * as React from 'react';
import { useUser, hasCapability } from '@/hooks/use-user';
import { ErrorState } from '@/components/ui/error-state';
import { EntityHeader } from '@/components/ui/entity-header';
import { ActiveMappingsTab } from './components/ActiveMappingsTab';
import { UnmappedSpendTab } from './components/UnmappedSpendTab';
import { CarrierInventoryTab } from './components/CarrierInventoryTab';

export default function PaidMediaMappingPage() {
    const { data: user, isLoading } = useUser();
    const [activeTab, setActiveTab] = React.useState('mappings');

    if (isLoading) return null;
    
    // Admin / OPS only
    if (!hasCapability(user, ['ADMIN', 'OPS'])) {
        return <ErrorState message="You do not have permission to view Paid Media Mapping." />;
    }

    return (
        <div className="p-8 pb-24 max-w-7xl mx-auto">
            <EntityHeader title="Paid Media Mapping" subtitle="Global control center for campaign attribution rules, DID normalization, and unallocated spend resolution." />
            
            <div className="mt-8 border-b border-slate-800">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                    <button
                        onClick={() => setActiveTab('mappings')}
                        className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                            activeTab === 'mappings'
                                ? 'border-emerald-400 text-slate-100'
                                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-600'
                        }`}
                    >
                        Active Mappings
                    </button>
                    <button
                        onClick={() => setActiveTab('unmapped')}
                        className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                            activeTab === 'unmapped'
                                ? 'border-emerald-400 text-slate-100'
                                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-600'
                        }`}
                    >
                        Unmapped Spend Inbox
                    </button>
                    <button
                        onClick={() => setActiveTab('inventory')}
                        className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                            activeTab === 'inventory'
                                ? 'border-emerald-400 text-slate-100'
                                : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-600'
                        }`}
                    >
                        Carrier / DID Inventory
                    </button>
                </nav>
            </div>

            <div className="mt-8">
                {activeTab === 'mappings' && <ActiveMappingsTab />}
                {activeTab === 'unmapped' && <UnmappedSpendTab />}
                {activeTab === 'inventory' && <CarrierInventoryTab />}
            </div>
        </div>
    );
}
