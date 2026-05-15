const fs = require('fs');
const path = require('path');

const adminRoutes = [
    { name: 'overview', method: 'getBookOverview' },
    { name: 'carriers', method: 'getCarrierBookQuality' },
    { name: 'agencies', method: 'getAgencyBookQuality' },
    { name: 'managers', method: 'getManagerBookQuality' },
    { name: 'producers', method: 'getProducerBookQuality' },
    { name: 'concentration', method: 'getBookConcentrationRisk' },
    { name: 'cohorts', method: 'getCohortSurvivorship' }
];

const agencyRoutes = [
    { name: 'overview', method: 'getBookOverview' },
    { name: 'carriers', method: 'getCarrierBookQuality' },
    { name: 'managers', method: 'getManagerBookQuality' },
    { name: 'producers', method: 'getProducerBookQuality' },
    { name: 'concentration', method: 'getBookConcentrationRisk' },
    { name: 'cohorts', method: 'getCohortSurvivorship' }
];

function generateRoute(scope, name, method) {
    const roleCheck = scope === 'admin' 
        ? "if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });"
        : "if (user.role !== 'MANAGER' && user.role !== 'AGENT' && user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });";
    const serviceScope = scope === 'admin' ? "'GLOBAL'" : "'ORG_DOWNLINE'";
    return `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        ${roleCheck}
        const url = new URL(request.url);
        const issue_date_to = url.searchParams.get('issue_date_to');
        const filters = { issue_date_to };

        const data = await BookValueIntelligenceService.${method}(user, filters, ${serviceScope});
        return NextResponse.json(data);
    } catch (error: any) {
        if (error.message === 'Forbidden') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
`;
}

adminRoutes.forEach(route => {
    fs.writeFileSync(path.join(__dirname, `app/api/admin/book/${route.name}/route.ts`), generateRoute('admin', route.name, route.method));
});

agencyRoutes.forEach(route => {
    fs.writeFileSync(path.join(__dirname, `app/api/agency/book/${route.name}/route.ts`), generateRoute('agency', route.name, route.method));
});

const generateSnapshotsRoute = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        await BookValueIntelligenceService.generateBookSnapshots();
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
`;
fs.writeFileSync(path.join(__dirname, 'app/api/admin/book/snapshots/generate/route.ts'), generateSnapshotsRoute);

// Admin Page
const adminPage = `import React from 'react';
import { BookOverviewCards } from '@/components/book/BookOverviewCards';
import { CarrierMixTable } from '@/components/book/CarrierMixTable';
import { AgencyBookQualityTable } from '@/components/book/AgencyBookQualityTable';
import { ManagerBookQualityTable } from '@/components/book/ManagerBookQualityTable';
import { ProducerBookQualityTable } from '@/components/book/ProducerBookQualityTable';
import { ConcentrationRiskTable } from '@/components/book/ConcentrationRiskTable';
import { CohortSurvivorshipTable } from '@/components/book/CohortSurvivorshipTable';
import { BookCompositionTable } from '@/components/book/BookCompositionTable';

export default function AdminBookPage() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <h1 className="text-2xl font-semibold text-gray-900">Book Intelligence</h1>
            <p className="text-sm text-gray-500">Phase 34 Realized Value & Composition</p>
            <div className="grid grid-cols-1 gap-6">
                <BookOverviewCards data={{}} />
                <CarrierMixTable data={[]} />
                <AgencyBookQualityTable data={[]} />
                <ManagerBookQualityTable data={[]} />
                <ProducerBookQualityTable data={[]} />
                <ConcentrationRiskTable data={{}} />
                <CohortSurvivorshipTable data={[]} />
                <BookCompositionTable data={{}} />
            </div>
        </div>
    );
}
`;
fs.writeFileSync(path.join(__dirname, 'app/(dashboard)/admin/book/page.tsx'), adminPage);

// Agency Page
const agencyPage = `import React from 'react';
import { BookOverviewCards } from '@/components/book/BookOverviewCards';
import { CarrierMixTable } from '@/components/book/CarrierMixTable';
import { ManagerBookQualityTable } from '@/components/book/ManagerBookQualityTable';
import { ProducerBookQualityTable } from '@/components/book/ProducerBookQualityTable';
import { ConcentrationRiskTable } from '@/components/book/ConcentrationRiskTable';
import { CohortSurvivorshipTable } from '@/components/book/CohortSurvivorshipTable';
import { BookCompositionTable } from '@/components/book/BookCompositionTable';

export default function AgencyBookPage() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <h1 className="text-2xl font-semibold text-gray-900">Agency Book Intelligence</h1>
            <p className="text-sm text-gray-500">Phase 34 Realized Value & Composition</p>
            <div className="grid grid-cols-1 gap-6">
                <BookOverviewCards data={{}} />
                <CarrierMixTable data={[]} />
                <ManagerBookQualityTable data={[]} />
                <ProducerBookQualityTable data={[]} />
                <ConcentrationRiskTable data={{}} />
                <CohortSurvivorshipTable data={[]} />
                <BookCompositionTable data={{}} />
            </div>
        </div>
    );
}
`;
fs.writeFileSync(path.join(__dirname, 'app/(dashboard)/agency/book/page.tsx'), agencyPage);

