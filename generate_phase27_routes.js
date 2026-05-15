const fs = require('fs');
const path = require('path');

const routes = {
    'app/api/admin/finance/commission-status/route.ts': `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommissionStatusService } from '@/lib/services/commission-status.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            carrier_id: searchParams.get('carrier_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            commission_status: searchParams.get('commission_status') || undefined,
            search: searchParams.get('search') || undefined,
        };

        const data = await CommissionStatusService.listCommissionStatuses(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) return NextResponse.json({ error: e.message }, { status: e.status });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const payload = await request.json();
        const data = await CommissionStatusService.updateCommissionStatus(user, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) return NextResponse.json({ error: e.message }, { status: e.status });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}`,

    'app/api/admin/finance/commission-status/[id]/history/route.ts': `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommissionStatusService } from '@/lib/services/commission-status.service';

export async function GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const data = await CommissionStatusService.getCommissionStatusHistory(user, params.id);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message || 'Internal error' }, { status: e.status || 500 });
    }
}`,

    'app/api/admin/finance/commission-status/history/route.ts': `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommissionStatusService } from '@/lib/services/commission-status.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            carrier_id: searchParams.get('carrier_id') || undefined,
            commission_status: searchParams.get('commission_status') || undefined,
            reason_code: searchParams.get('reason_code') || undefined,
        };
        const data = await CommissionStatusService.listCommissionStatusHistory(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message || 'Internal error' }, { status: e.status || 500 });
    }
}`,

    'app/api/agency/finance/commission-status/route.ts': `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ORG_OWNER' && user.role !== 'ORG_ADMIN' && user.role !== 'ORG_MANAGER') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const res = await pool.query(\`
            SELECT pc.id, pc.commission_status, pc.commission_status_updated_at,
                   c.name as carrier_name, p.policy_number, u.first_name as agent_first_name, u.last_name as agent_last_name
            FROM policy_commissions pc
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON pc.agent_id = u.id
            WHERE pc.organization_id = (SELECT organization_id FROM users WHERE id = $1)
            ORDER BY pc.commission_status_updated_at DESC NULLS LAST
            LIMIT 50
        \`, [user.userId]);

        return NextResponse.json({ ok: true, data: res.rows });
    } catch (e: any) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}`,

    'app/api/agent/finance/commission-status/route.ts': `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ORG_AGENT') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const res = await pool.query(\`
            SELECT pc.id, pc.commission_status, pc.commission_status_updated_at,
                   c.name as carrier_name, p.policy_number
            FROM policy_commissions pc
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN carriers c ON p.carrier_id = c.id
            WHERE pc.agent_id = $1
            ORDER BY pc.commission_status_updated_at DESC NULLS LAST
            LIMIT 50
        \`, [user.userId]);

        return NextResponse.json({ ok: true, data: res.rows });
    } catch (e: any) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}`
};

for (const [filepath, content] of Object.entries(routes)) {
    fs.mkdirSync(path.dirname(filepath), { recursive: true });
    fs.writeFileSync(filepath, content);
    console.log('Created ' + filepath);
}
