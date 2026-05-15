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
    const roles = scope === 'admin' ? "['ADMIN', 'OPS']" : "['ORG_OWNER', 'ORG_ADMIN']";
    const serviceScope = scope === 'admin' ? "'GLOBAL'" : "'ORG_DOWNLINE'";
    return `import { NextResponse } from 'next/server';
import { requireUser } from '../../../../../lib/auth/require-user';
import { BookValueIntelligenceService } from '../../../../../lib/services/book-value-intelligence.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser(${roles});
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

// Admin Generation Route
const generateSnapshotsRoute = `import { NextResponse } from 'next/server';
import { requireUser } from '../../../../../lib/auth/require-user';
import { BookValueIntelligenceService } from '../../../../../lib/services/book-value-intelligence.service';

export async function POST(request: Request) {
    try {
        await requireUser(['ADMIN', 'OPS']);
        await BookValueIntelligenceService.generateBookSnapshots();
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
`;
fs.writeFileSync(path.join(__dirname, 'app/api/admin/book/snapshots/generate/route.ts'), generateSnapshotsRoute);
