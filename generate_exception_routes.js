const fs = require('fs');
const path = require('path');

const baseDir = path.join('app', 'api', 'admin', 'ops', 'exceptions');
const repairsDir = path.join('app', 'api', 'admin', 'ops', 'repairs');

[baseDir, repairsDir, path.join(repairsDir, '[id]')].forEach(dir => {
    fs.mkdirSync(dir, { recursive: true });
});

const queues = ['overview', 'cases', 'payouts', 'jobs', 'automations', 'integrity'];

for (const queue of queues) {
    const routePath = path.join(baseDir, queue, 'route.ts');
    fs.mkdirSync(path.join(baseDir, queue), { recursive: true });
    
    let methodName = 'getExceptionOverview';
    if (queue === 'cases') methodName = 'listCaseExceptions';
    if (queue === 'payouts') methodName = 'listPayoutExceptions';
    if (queue === 'jobs') methodName = 'listJobExceptions';
    if (queue === 'automations') methodName = 'listAutomationExceptions';
    if (queue === 'integrity') methodName = 'listIntegrityExceptions';

    const content = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            status: searchParams.get('status') || undefined,
            target_entity_type: searchParams.get('target_entity_type') || undefined
        };

        const data = await ExceptionOpsService.${methodName}(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.statusCode });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
`;
    fs.writeFileSync(routePath, content);
}

// Repair Execution Route
fs.mkdirSync(path.join(baseDir, 'repair'), { recursive: true });
const repairExecRoute = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const payload = await request.json();

        const data = await ExceptionOpsService.runRepairAction(user, payload);
        return NextResponse.json(data);
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.statusCode });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
`;
fs.writeFileSync(path.join(baseDir, 'repair', 'route.ts'), repairExecRoute);

// Repair History Route
const repairsRoute = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            status: searchParams.get('status') || undefined,
            target_entity_type: searchParams.get('target_entity_type') || undefined
        };

        const data = await ExceptionOpsService.listRepairHistory(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.statusCode });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
`;
fs.writeFileSync(path.join(repairsDir, 'route.ts'), repairsRoute);

// Repair Detail Route
const repairDetailRoute = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const data = await ExceptionOpsService.getRepairActionDetail(user, params.id);
        if (!data) return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.statusCode });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
`;
fs.writeFileSync(path.join(repairsDir, '[id]', 'route.ts'), repairDetailRoute);

console.log('Exception and Repair routes generated successfully.');
