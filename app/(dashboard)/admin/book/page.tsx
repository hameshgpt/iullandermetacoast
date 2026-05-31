import { BookAlertsPanel } from '@/components/book/BookAlertsPanel';
import { BookIntelligenceAlertsService } from '@/lib/services/book-intelligence-alerts.service';
import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';
import { BookOverviewCards } from '@/components/book/BookOverviewCards';
import { CarrierMixTable } from '@/components/book/CarrierMixTable';
import { AgencyBookQualityTable } from '@/components/book/AgencyBookQualityTable';
import { ManagerBookQualityTable } from '@/components/book/ManagerBookQualityTable';
import { ProducerBookQualityTable } from '@/components/book/ProducerBookQualityTable';
import { ConcentrationRiskTable } from '@/components/book/ConcentrationRiskTable';
import { CohortSurvivorshipTable } from '@/components/book/CohortSurvivorshipTable';
import { BookCompositionTable } from '@/components/book/BookCompositionTable';
import { BookFreshnessIndicator } from '@/components/book/BookFreshnessIndicator';
import { ForceGenerateButton } from '@/components/book/ForceGenerateButton';
import { BookWatchlistPanel } from '@/components/book/BookWatchlistPanel';
import { BookSavedViews } from '@/components/book/BookSavedViews';

export const dynamic = 'force-dynamic';

export default async function AdminBookPage({ searchParams }: { searchParams: { [key: string]: string | undefined } }) {
    const user = await requireUser();
    
    const SCOPE = 'GLOBAL';
    const view = searchParams.view || 'Default';
    
    let filters: any = {
        carrier_id: searchParams.carrier_id,
        organization_id: searchParams.organization_id,
        target_user_id: searchParams.target_user_id,
    };

    if (view === 'Carrier Risk') {
        // No strict filters, but tables will sort by risk natively or we just leave filters open
    }

    const [
        health,
        overview,
        carriers,
        agencies,
        managers,
        producers,
        concentration,
        cohorts,
        alerts
    ] = await Promise.all([
        BookValueIntelligenceService.getSnapshotHealth(SCOPE),
        BookValueIntelligenceService.getBookOverview(user, filters, SCOPE),
        BookValueIntelligenceService.getCarrierBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getAgencyBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getManagerBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getProducerBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getBookConcentrationRisk(user, filters, SCOPE),
        BookValueIntelligenceService.getCohortSurvivorship(user, filters, SCOPE),
        BookIntelligenceAlertsService.getAlertsForUser(user as any, SCOPE, filters)
    ]);

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex items-center justify-between mb-2">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-100">Book Intelligence</h1>
                    <p className="text-sm text-gray-500">Global Realized Value & Composition</p>
                </div>
                <ForceGenerateButton />
            </div>

            <BookSavedViews activeView={view} />
            
            <BookFreshnessIndicator health={health} />
            
            {view === 'Watchlist' ? (
                <BookWatchlistPanel userRole={user.role as string} />
            ) : null}

            {view !== 'Watchlist' && <BookWatchlistPanel userRole={user.role as string} />}

            <BookOverviewCards 
                overview={overview} 
                alerts={alerts} 
                health={health} 
                carriers={carriers} 
                producers={producers} 
                managers={managers}
            />

            <BookAlertsPanel initialAlerts={alerts} userRole={user.role as string} defaultScope="GLOBAL" />
            
            <div id="drilldown" className="grid grid-cols-1 gap-6 mt-8 scroll-mt-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <CarrierMixTable data={carriers} />
                    <ConcentrationRiskTable data={concentration} />
                </div>

                <AgencyBookQualityTable data={agencies} />
                <ManagerBookQualityTable data={managers} />
                <ProducerBookQualityTable data={producers} />
                <CohortSurvivorshipTable data={cohorts} />
                <BookCompositionTable data={overview} />
            </div>
        </div>
    );
}
