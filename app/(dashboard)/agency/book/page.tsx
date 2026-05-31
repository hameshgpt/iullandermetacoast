import { BookAlertsPanel } from '@/components/book/BookAlertsPanel';
import { BookIntelligenceAlertsService } from '@/lib/services/book-intelligence-alerts.service';
import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';
import { BookOverviewCards } from '@/components/book/BookOverviewCards';
import { CarrierMixTable } from '@/components/book/CarrierMixTable';
import { ManagerBookQualityTable } from '@/components/book/ManagerBookQualityTable';
import { ProducerBookQualityTable } from '@/components/book/ProducerBookQualityTable';
import { ConcentrationRiskTable } from '@/components/book/ConcentrationRiskTable';
import { CohortSurvivorshipTable } from '@/components/book/CohortSurvivorshipTable';
import { BookCompositionTable } from '@/components/book/BookCompositionTable';
import { BookFreshnessIndicator } from '@/components/book/BookFreshnessIndicator';

export const dynamic = 'force-dynamic';

export default async function AgencyBookPage() {
    const user = await requireUser();
    
    // Agency uses ORG_DOWNLINE scope natively
    const SCOPE = 'ORG_DOWNLINE';
    const filters = {};

    const [
        health,
        overview,
        carriers,
        managers,
        producers,
        concentration,
        cohorts,
        alerts
    ] = await Promise.all([
        BookValueIntelligenceService.getSnapshotHealth(SCOPE),
        BookValueIntelligenceService.getBookOverview(user, filters, SCOPE),
        BookValueIntelligenceService.getCarrierBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getManagerBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getProducerBookQuality(user, filters, SCOPE),
        BookValueIntelligenceService.getBookConcentrationRisk(user, filters, SCOPE),
        BookValueIntelligenceService.getCohortSurvivorship(user, filters, SCOPE),
        BookIntelligenceAlertsService.getAlertsForUser(user as any, SCOPE)
    ]);

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <h1 className="text-2xl font-semibold text-slate-100">Agency Book Intelligence</h1>
            <p className="text-sm text-gray-500">Organizational Realized Value & Composition</p>
            
            <BookFreshnessIndicator health={health} />
            <BookAlertsPanel initialAlerts={alerts} userRole={user.role as string} defaultScope="ORG_DOWNLINE" />

            <div className="grid grid-cols-1 gap-6">
                <BookOverviewCards overview={overview} />
                <CarrierMixTable data={carriers} />
                <ManagerBookQualityTable data={managers} />
                <ProducerBookQualityTable data={producers} />
                <ConcentrationRiskTable data={concentration} />
                <CohortSurvivorshipTable data={cohorts} />
                <BookCompositionTable data={{}} />
            </div>
        </div>
    );
}

