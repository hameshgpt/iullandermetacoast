# Phase 31 Artifact Code Pack

## migrations/037_phase31_chargeback_accounting.sql
```sql
-- 037_phase31_chargeback_accounting.sql

-- 1. Create chargeback_cases table
CREATE TABLE IF NOT EXISTS public.chargeback_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    agent_id UUID NULL REFERENCES public.users(id),
    policy_id UUID NULL REFERENCES public.policies(id),
    application_id UUID NULL REFERENCES public.applications(id),
    policy_commission_id UUID NULL REFERENCES public.policy_commissions(id),
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'PARTIALLY_RECOVERED', 'RECOVERED', 'WRITTEN_OFF', 'VOID')),
    reason_code TEXT NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    opened_by_user_id UUID NULL REFERENCES public.users(id),
    notes TEXT NULL,
    CONSTRAINT chk_chargeback_case_source CHECK (
        policy_commission_id IS NOT NULL OR 
        policy_id IS NOT NULL OR 
        application_id IS NOT NULL
    )
);

CREATE INDEX IF NOT EXISTS idx_chargeback_cases_org ON public.chargeback_cases(organization_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_agent ON public.chargeback_cases(agent_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_policy ON public.chargeback_cases(policy_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_policy_comm ON public.chargeback_cases(policy_commission_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_status ON public.chargeback_cases(status);

-- 2. Create chargeback_entries table
CREATE TABLE IF NOT EXISTS public.chargeback_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chargeback_case_id UUID NOT NULL REFERENCES public.chargeback_cases(id) ON DELETE CASCADE,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('REVERSAL', 'RECOVERY', 'ADJUSTMENT', 'WRITE_OFF')),
    effective_at TIMESTAMPTZ NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by_user_id UUID NULL REFERENCES public.users(id),
    note TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_chargeback_entries_case ON public.chargeback_entries(chargeback_case_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_entries_effective_at ON public.chargeback_entries(effective_at);
```

## lib/services/chargeback-accounting.service.ts
```typescript
import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import { randomUUID } from 'crypto';

export class ChargebackAccountingService {
    private static timezoneOffset = "AT TIME ZONE 'America/New_York'";

    public static async createChargebackCase(user: AppUser, payload: {
        agent_id?: string | null,
        policy_id?: string | null,
        application_id?: string | null,
        policy_commission_id?: string | null,
        reason_code: string,
        notes?: string | null
    }) {
        if (!payload.policy_id && !payload.application_id && !payload.policy_commission_id) {
            throw new Error('Chargeback case must link to source business (policy_id, application_id, or policy_commission_id)');
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Determine Organization
            let orgId = user.organization_id;
            let agentId = payload.agent_id || null;

            if (payload.policy_commission_id) {
                const { rows } = await client.query('SELECT organization_id, agent_id FROM policy_commissions WHERE id = $1', [payload.policy_commission_id]);
                if (rows.length > 0) { orgId = rows[0].organization_id; agentId = agentId || rows[0].agent_id; }
            } else if (payload.policy_id) {
                const { rows } = await client.query('SELECT organization_id, agent_id FROM policies WHERE id = $1', [payload.policy_id]);
                if (rows.length > 0) { orgId = rows[0].organization_id; agentId = agentId || rows[0].agent_id; }
            } else if (payload.application_id) {
                const { rows } = await client.query('SELECT organization_id, agent_id FROM applications WHERE id = $1', [payload.application_id]);
                if (rows.length > 0) { orgId = rows[0].organization_id; agentId = agentId || rows[0].agent_id; }
            }

            const caseId = randomUUID();
            await client.query(`
                INSERT INTO chargeback_cases (
                    id, organization_id, agent_id, policy_id, application_id, policy_commission_id,
                    status, reason_code, opened_at, opened_by_user_id, notes
                ) VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', $7, NOW(), $8, $9)
            `, [
                caseId, orgId, agentId, payload.policy_id || null, payload.application_id || null, payload.policy_commission_id || null,
                payload.reason_code, user.id, payload.notes || null
            ]);

            await client.query('COMMIT');
            return await this.getChargebackCaseDetail(user, caseId);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    public static async addChargebackEntry(user: AppUser, chargebackCaseId: string, payload: {
        entry_type: 'REVERSAL' | 'RECOVERY' | 'ADJUSTMENT' | 'WRITE_OFF',
        amount: number,
        effective_at: Date | string,
        note?: string | null
    }) {
        if (payload.amount < 0) {
            throw new Error('Entry amount must be a positive absolute magnitude');
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const entryId = randomUUID();
            await client.query(`
                INSERT INTO chargeback_entries (id, chargeback_case_id, entry_type, amount, effective_at, created_by_user_id, note)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
            `, [entryId, chargebackCaseId, payload.entry_type, payload.amount, payload.effective_at, user.id, payload.note || null]);

            await this.recomputeChargebackCaseState(chargebackCaseId, client);

            await client.query('COMMIT');
            return await this.getChargebackCaseDetail(user, chargebackCaseId);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    public static async recomputeChargebackCaseState(chargebackCaseId: string, dbClient?: any) {
        const client = dbClient || await pool.connect();
        try {
            const { rows } = await client.query(`
                SELECT entry_type, amount FROM chargeback_entries WHERE chargeback_case_id = $1
            `, [chargebackCaseId]);

            let total_reversal_amount = 0;
            let total_recovered_amount = 0;
            let written_off_amount = 0;

            for (const row of rows) {
                const amt = Number(row.amount);
                if (row.entry_type === 'REVERSAL') total_reversal_amount += amt;
                else if (row.entry_type === 'RECOVERY') total_recovered_amount += amt;
                else if (row.entry_type === 'WRITE_OFF') written_off_amount += amt;
                // ADJUSTMENT ignores for outstanding
            }

            const outstanding_chargeback_amount = total_reversal_amount - total_recovered_amount - written_off_amount;

            let status = 'OPEN';
            if (outstanding_chargeback_amount <= 0 && written_off_amount === 0) {
                status = 'RECOVERED';
            } else if (outstanding_chargeback_amount <= 0 && written_off_amount > 0) {
                status = 'WRITTEN_OFF';
            } else if (outstanding_chargeback_amount > 0 && total_recovered_amount > 0) {
                status = 'PARTIALLY_RECOVERED';
            }

            // Only update if not already VOID
            await client.query(`
                UPDATE chargeback_cases SET status = $1 WHERE id = $2 AND status != 'VOID'
            `, [status, chargebackCaseId]);

        } finally {
            if (!dbClient) client.release();
        }
    }

    public static async voidChargebackCase(user: AppUser, chargebackCaseId: string) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('Only ADMIN/OPS can void cases');
        await pool.query(`UPDATE chargeback_cases SET status = 'VOID' WHERE id = $1`, [chargebackCaseId]);
        return await this.getChargebackCaseDetail(user, chargebackCaseId);
    }

    private static getScopeCte(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        if (scopeType === 'GLOBAL') {
            if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('403 Forbidden: Global scope requires ADMIN or OPS');
            return `
                scoped_orgs AS (SELECT id as organization_id FROM organizations),
                scoped_users AS (SELECT id as user_id FROM users)
            `;
        }
        if (scopeType === 'ORG_DOWNLINE') {
            if (!user.organization_id) throw new Error('User has no organization');
            return `
                scoped_orgs AS (
                    SELECT id as organization_id FROM organizations WHERE id = '${user.organization_id}'
                ),
                scoped_users AS (
                    SELECT user_id FROM organization_memberships WHERE organization_id = '${user.organization_id}' AND is_active = true
                )
            `;
        }
        if (scopeType === 'MANAGER_DOWNLINE') {
            return `
                scoped_orgs AS (SELECT id as organization_id FROM organizations WHERE id = '${user.organization_id}'),
                scoped_users AS (
                    SELECT id as user_id FROM users WHERE manager_id = '${user.id}' OR id = '${user.id}'
                )
            `;
        }
        throw new Error('Invalid scopeType');
    }

    private static getMetricsCte() {
        return `
            case_metrics AS (
                SELECT 
                    cc.id,
                    COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'REVERSAL'), 0) as total_reversal_amount,
                    COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'RECOVERY'), 0) as total_recovered_amount,
                    COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'WRITE_OFF'), 0) as written_off_amount,
                    (COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'REVERSAL'), 0) - COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'RECOVERY'), 0) - COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'WRITE_OFF'), 0)) as outstanding_chargeback_amount,
                    (COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'REVERSAL'), 0) - COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'RECOVERY'), 0)) as net_negative_impact,
                    MAX(pc.estimated_commission) as original_commission_amount,
                    MAX(u.first_name || ' ' || u.last_name) as agent_name
                FROM chargeback_cases cc
                LEFT JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                LEFT JOIN policy_commissions pc ON cc.policy_commission_id = pc.id
                LEFT JOIN users u ON cc.agent_id = u.id
                GROUP BY cc.id
            )
        `;
    }

    public static async getChargebackCaseDetail(user: AppUser, id: string) {
        const query = `
            WITH ${this.getScopeCte(user, (user.role === 'ADMIN' || user.role === 'OPS') ? 'GLOBAL' : 'ORG_DOWNLINE')},
            ${this.getMetricsCte()}
            SELECT 
                cc.*,
                cm.total_reversal_amount,
                cm.total_recovered_amount,
                cm.written_off_amount,
                cm.outstanding_chargeback_amount,
                cm.net_negative_impact,
                cm.original_commission_amount,
                cm.agent_name,
                (SELECT json_agg(row_to_json(e)) FROM (SELECT * FROM chargeback_entries WHERE chargeback_case_id = cc.id ORDER BY effective_at DESC) e) as entries
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE cc.id = $1
            AND (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
        `;
        const { rows } = await pool.query(query, [id]);
        return rows[0] || null;
    }

    public static async listChargebackCases(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                cc.*,
                cm.total_reversal_amount,
                cm.total_recovered_amount,
                cm.written_off_amount,
                cm.outstanding_chargeback_amount,
                cm.net_negative_impact,
                cm.original_commission_amount,
                cm.agent_name
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
        `;
        
        const params: any[] = [];
        if (filters.status) {
            params.push(filters.status);
            sql += ` AND cc.status = $${params.length}`;
        }
        if (filters.agent_id) {
            params.push(filters.agent_id);
            sql += ` AND cc.agent_id = $${params.length}`;
        }

        sql += ` ORDER BY cc.opened_at DESC`;
        const { rows } = await pool.query(sql, params);
        return rows;
    }

    public static async getChargebackOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                COUNT(*) as total_cases,
                COALESCE(SUM(cm.original_commission_amount), 0) as total_original_commission,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.written_off_amount), 0) as total_written_off,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as total_net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
        `;
        const { rows } = await pool.query(sql);
        return rows[0];
    }

    public static async getAgentChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                cc.agent_id,
                cm.agent_name,
                COUNT(*) as case_count,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE cc.agent_id IS NOT NULL 
              AND (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
            GROUP BY cc.agent_id, cm.agent_name
            ORDER BY total_outstanding DESC
        `;
        const { rows } = await pool.query(sql);
        return rows;
    }

    public static async getManagerChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                u.manager_id,
                COALESCE(m.first_name || ' ' || m.last_name, 'No Manager') as manager_name,
                COUNT(cc.id) as case_count,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            JOIN users u ON cc.agent_id = u.id
            LEFT JOIN users m ON u.manager_id = m.id
            WHERE cc.agent_id IS NOT NULL 
              AND (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
            GROUP BY u.manager_id, manager_name
            ORDER BY total_outstanding DESC
        `;
        const { rows } = await pool.query(sql);
        return rows;
    }

    public static async getAgencyChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                cc.organization_id,
                o.name as organization_name,
                COUNT(cc.id) as case_count,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            JOIN organizations o ON cc.organization_id = o.id
            WHERE (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
            GROUP BY cc.organization_id, o.name
            ORDER BY total_outstanding DESC
        `;
        const { rows } = await pool.query(sql);
        return rows;
    }
}
```

## app/api/admin/chargebacks/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const { searchParams } = new URL(request.url);
        const filters = { status: searchParams.get('status'), agent_id: searchParams.get('agent_id') };
        
        const data = await ChargebackAccountingService.listChargebackCases(user, filters, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const payload = await request.json();
        const data = await ChargebackAccountingService.createChargebackCase(user, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/admin/chargebacks/overview/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const data = await ChargebackAccountingService.getChargebackOverview(user, {}, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/admin/chargebacks/agents/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const data = await ChargebackAccountingService.getAgentChargebackExposure(user, {}, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/admin/chargebacks/managers/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const data = await ChargebackAccountingService.getManagerChargebackExposure(user, {}, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/admin/chargebacks/agencies/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const data = await ChargebackAccountingService.getAgencyChargebackExposure(user, {}, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/admin/chargebacks/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const data = await ChargebackAccountingService.getChargebackCaseDetail(user, params.id);
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/admin/chargebacks/[id]/entries/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const payload = await request.json();
        const data = await ChargebackAccountingService.addChargebackEntry(user, params.id, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/agency/chargebacks/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const { searchParams } = new URL(request.url);
        const filters = { status: searchParams.get('status'), agent_id: searchParams.get('agent_id') };
        
        const data = await ChargebackAccountingService.listChargebackCases(user, filters, 'ORG_DOWNLINE');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/agency/chargebacks/overview/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const data = await ChargebackAccountingService.getChargebackOverview(user, {}, 'ORG_DOWNLINE');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/agency/chargebacks/agents/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const data = await ChargebackAccountingService.getAgentChargebackExposure(user, {}, 'ORG_DOWNLINE');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/agency/chargebacks/managers/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const data = await ChargebackAccountingService.getManagerChargebackExposure(user, {}, 'ORG_DOWNLINE');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/api/agency/chargebacks/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const data = await ChargebackAccountingService.getChargebackCaseDetail(user, params.id);
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

## app/(dashboard)/admin/chargebacks/page.tsx
```tsx
'use client';
import { useState, useEffect } from 'react';
import { ChargebackOverviewCards } from '@/components/chargebacks/ChargebackOverviewCards';
import { ChargebackCaseTable } from '@/components/chargebacks/ChargebackCaseTable';
import { AgencyChargebackExposureTable } from '@/components/chargebacks/AgencyChargebackExposureTable';
import { ChargebackFilters } from '@/components/chargebacks/ChargebackFilters';

export default function AdminChargebacksPage() {
    const [overview, setOverview] = useState(null);
    const [cases, setCases] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [filters, setFilters] = useState({});

    useEffect(() => {
        fetch('/api/admin/chargebacks/overview').then(r => r.json()).then(d => { if(d.ok) setOverview(d.data); });
        fetch('/api/admin/chargebacks/agencies').then(r => r.json()).then(d => { if(d.ok) setAgencies(d.data); });
    }, []);

    useEffect(() => {
        const query = new URLSearchParams(filters).toString();
        fetch('/api/admin/chargebacks?' + query).then(r => r.json()).then(d => { if(d.ok) setCases(d.data); });
    }, [filters]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6">Chargeback Accounting Engine</h1>
            <ChargebackOverviewCards data={overview} />
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Agency Exposure</h2>
                <AgencyChargebackExposureTable data={agencies} />
            </div>
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Chargeback Cases</h2>
                <ChargebackFilters filters={filters} setFilters={setFilters} />
                <ChargebackCaseTable data={cases} basePath="/admin/chargebacks" />
            </div>
        </div>
    );
}```

## app/(dashboard)/admin/chargebacks/[id]/page.tsx
```tsx
'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ChargebackEntryTable } from '@/components/chargebacks/ChargebackEntryTable';

export default function AdminChargebackDetail() {
    const params = useParams();
    const [caseData, setCaseData] = useState<any>(null);

    useEffect(() => {
        fetch('/api/admin/chargebacks/' + params.id).then(r => r.json()).then(d => { if(d.ok) setCaseData(d.data); });
    }, [params.id]);

    if (!caseData) return <div className="p-6">Loading...</div>;

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-2">Chargeback Case {caseData.reason_code}</h1>
            <p className="text-gray-500 mb-6">Status: {caseData.status} | Agent: {caseData.agent_name}</p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 bg-white p-4 rounded shadow">
                <div><span className="text-gray-500">Reversals:</span> <span className="text-red-600 font-bold">${(Number(caseData.total_reversal_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Recovered:</span> <span className="text-green-600 font-bold">${(Number(caseData.total_recovered_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Outstanding:</span> <span className="font-bold">${(Number(caseData.outstanding_chargeback_amount)||0).toLocaleString()}</span></div>
            </div>

            <h2 className="text-xl font-bold mb-4">Ledger Entries</h2>
            <ChargebackEntryTable data={caseData.entries || []} />
        </div>
    );
}```

## app/(dashboard)/agency/chargebacks/page.tsx
```tsx
'use client';
import { useState, useEffect } from 'react';
import { ChargebackOverviewCards } from '@/components/chargebacks/ChargebackOverviewCards';
import { ChargebackCaseTable } from '@/components/chargebacks/ChargebackCaseTable';
import { AgentChargebackExposureTable } from '@/components/chargebacks/AgentChargebackExposureTable';
import { ChargebackFilters } from '@/components/chargebacks/ChargebackFilters';

export default function AgencyChargebacksPage() {
    const [overview, setOverview] = useState(null);
    const [cases, setCases] = useState([]);
    const [agents, setAgents] = useState([]);
    const [filters, setFilters] = useState({});

    useEffect(() => {
        fetch('/api/agency/chargebacks/overview').then(r => r.json()).then(d => { if(d.ok) setOverview(d.data); });
        fetch('/api/agency/chargebacks/agents').then(r => r.json()).then(d => { if(d.ok) setAgents(d.data); });
    }, []);

    useEffect(() => {
        const query = new URLSearchParams(filters).toString();
        fetch('/api/agency/chargebacks?' + query).then(r => r.json()).then(d => { if(d.ok) setCases(d.data); });
    }, [filters]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6">Chargeback Accounting</h1>
            <ChargebackOverviewCards data={overview} />
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Agent Exposure</h2>
                <AgentChargebackExposureTable data={agents} />
            </div>
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Chargeback Cases</h2>
                <ChargebackFilters filters={filters} setFilters={setFilters} />
                <ChargebackCaseTable data={cases} basePath="/agency/chargebacks" />
            </div>
        </div>
    );
}```

## app/(dashboard)/agency/chargebacks/[id]/page.tsx
```tsx
'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ChargebackEntryTable } from '@/components/chargebacks/ChargebackEntryTable';

export default function AgencyChargebackDetail() {
    const params = useParams();
    const [caseData, setCaseData] = useState<any>(null);

    useEffect(() => {
        fetch('/api/agency/chargebacks/' + params.id).then(r => r.json()).then(d => { if(d.ok) setCaseData(d.data); });
    }, [params.id]);

    if (!caseData) return <div className="p-6">Loading...</div>;

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-2">Chargeback Case {caseData.reason_code}</h1>
            <p className="text-gray-500 mb-6">Status: {caseData.status} | Agent: {caseData.agent_name}</p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 bg-white p-4 rounded shadow">
                <div><span className="text-gray-500">Reversals:</span> <span className="text-red-600 font-bold">${(Number(caseData.total_reversal_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Recovered:</span> <span className="text-green-600 font-bold">${(Number(caseData.total_recovered_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Outstanding:</span> <span className="font-bold">${(Number(caseData.outstanding_chargeback_amount)||0).toLocaleString()}</span></div>
            </div>

            <h2 className="text-xl font-bold mb-4">Ledger Entries</h2>
            <ChargebackEntryTable data={caseData.entries || []} />
        </div>
    );
}```

## components/chargebacks/AgentChargebackExposureTable.tsx
```tsx
'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function AgentChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Agent</TableHead><TableHead>Cases</TableHead><TableHead>Reversals</TableHead><TableHead>Recovered</TableHead><TableHead>Outstanding</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.agent_id}>
                            <TableCell>{row.agent_name}</TableCell>
                            <TableCell>{row.case_count}</TableCell>
                            <TableCell className="text-red-600">${(Number(row.total_reversals)||0).toLocaleString()}</TableCell>
                            <TableCell className="text-green-600">${(Number(row.total_recovered)||0).toLocaleString()}</TableCell>
                            <TableCell className="font-bold">${(Number(row.total_outstanding)||0).toLocaleString()}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}```

## components/chargebacks/ManagerChargebackExposureTable.tsx
```tsx
'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function ManagerChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Manager Downline</TableHead><TableHead>Cases</TableHead><TableHead>Reversals</TableHead><TableHead>Recovered</TableHead><TableHead>Outstanding</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.manager_id}>
                            <TableCell>{row.manager_name}</TableCell>
                            <TableCell>{row.case_count}</TableCell>
                            <TableCell className="text-red-600">${(Number(row.total_reversals)||0).toLocaleString()}</TableCell>
                            <TableCell className="text-green-600">${(Number(row.total_recovered)||0).toLocaleString()}</TableCell>
                            <TableCell className="font-bold">${(Number(row.total_outstanding)||0).toLocaleString()}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}```

## components/chargebacks/AgencyChargebackExposureTable.tsx
```tsx
'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function AgencyChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Agency</TableHead><TableHead>Cases</TableHead><TableHead>Reversals</TableHead><TableHead>Recovered</TableHead><TableHead>Outstanding</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.organization_id}>
                            <TableCell>{row.organization_name}</TableCell>
                            <TableCell>{row.case_count}</TableCell>
                            <TableCell className="text-red-600">${(Number(row.total_reversals)||0).toLocaleString()}</TableCell>
                            <TableCell className="text-green-600">${(Number(row.total_recovered)||0).toLocaleString()}</TableCell>
                            <TableCell className="font-bold">${(Number(row.total_outstanding)||0).toLocaleString()}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}```

## components/chargebacks/ChargebackCaseTable.tsx
```tsx
'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';

export function ChargebackCaseTable({ data, basePath }: { data: any[], basePath: string }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Opened At</TableHead><TableHead>Agent</TableHead><TableHead>Reason</TableHead><TableHead>Outstanding</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.id}>
                            <TableCell>{format(new Date(row.opened_at), 'MMM d, yyyy')}</TableCell>
                            <TableCell>{row.agent_name || 'N/A'}</TableCell>
                            <TableCell>{row.reason_code}</TableCell>
                            <TableCell className="font-medium text-red-600">${(Number(row.outstanding_chargeback_amount) || 0).toLocaleString()}</TableCell>
                            <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                            <TableCell><Link href={`${basePath}/${row.id}`} className="text-blue-600 hover:underline">View</Link></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}```

## components/chargebacks/ChargebackEntryTable.tsx
```tsx
'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

export function ChargebackEntryTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Effective Date</TableHead><TableHead>Type</TableHead><TableHead>Amount</TableHead><TableHead>Note</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.id}>
                            <TableCell>{format(new Date(row.effective_at), 'MMM d, yyyy')}</TableCell>
                            <TableCell><Badge variant="outline">{row.entry_type}</Badge></TableCell>
                            <TableCell className={row.entry_type === 'REVERSAL' ? 'text-red-600' : 'text-green-600'}>
                                ${Number(row.amount).toLocaleString()}
                            </TableCell>
                            <TableCell>{row.note || '-'}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}```

## components/chargebacks/ChargebackOverviewCards.tsx
```tsx
'use client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export function ChargebackOverviewCards({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Total Cases</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{data.total_cases || 0}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Outstanding Chargeback</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-red-600">${(Number(data.total_outstanding) || 0).toLocaleString()}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Total Recovered</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-green-600">${(Number(data.total_recovered) || 0).toLocaleString()}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Net Negative Impact</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-orange-600">${(Number(data.total_net_negative_impact) || 0).toLocaleString()}</p></CardContent></Card>
        </div>
    );
}```

## components/chargebacks/ChargebackFilters.tsx
```tsx
'use client';
export function ChargebackFilters({ filters, setFilters }: { filters: any, setFilters: any }) {
    return (
        <div className="flex gap-4 mb-4">
            <select className="border p-2 rounded" value={filters.status || ''} onChange={e => setFilters({...filters, status: e.target.value})}>
                <option value="">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="PARTIALLY_RECOVERED">Partially Recovered</option>
                <option value="RECOVERED">Recovered</option>
                <option value="WRITTEN_OFF">Written Off</option>
            </select>
        </div>
    );
}```

## lib/services/hierarchy-rollup.service.ts
```typescript
import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';

export class HierarchyRollupService {

    private static timezoneOffset = `AT TIME ZONE 'America/New_York'`;
    private static businessDate = `(NOW() AT TIME ZONE 'America/New_York')::date`;

    private static getScopeCte(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', params: any[]) {
        const userId = user.id;
        const orgId = (user as any).organization_id;

        let whereClause = '';
        switch (scopeType) {
            case 'GLOBAL':
                whereClause = '1=1';
                break;
            case 'ORG_DOWNLINE':
                params.push(orgId);
                whereClause = `u.id IN (SELECT user_id FROM organization_memberships WHERE organization_id = $${params.length})`;
                break;
            case 'MANAGER_DOWNLINE':
                params.push(userId);
                whereClause = `u.id IN (
                    WITH RECURSIVE downline AS (
                        SELECT id FROM users WHERE id = $${params.length}
                        UNION
                        SELECT u.id FROM users u INNER JOIN downline d ON u.manager_id = d.id
                    )
                    SELECT id FROM downline
                )`;
                break;
            case 'SELF_ONLY':
                params.push(userId);
                whereClause = `u.id = $${params.length}`;
                break;
        }

        return `
            WITH scoped_users AS (
                SELECT u.id as agent_id, u.manager_id, 
                       om.organization_id 
                FROM users u
                LEFT JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                WHERE ${whereClause}
            )
        `;
    }

    private static buildRollupQuery(
        user: AppUser, 
        filters: any, 
        scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY',
        groupBy: 'agent_id' | 'manager_id' | 'organization_id' | 'global'
    ) {
        const params: any[] = [];
        let dateFilter = '';
        if (filters.issue_date_from) {
            params.push(filters.issue_date_from);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date >= $${params.length}::date`;
        }
        if (filters.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date <= $${params.length}::date`;
        }
        if (filters.carrier_id) {
            params.push(filters.carrier_id);
            dateFilter += ` AND p.carrier_id = $${params.length}`;
        }

        let selectGroup = '';
        let joinGroup = '';
        let groupByClause = '';
        
        if (groupBy === 'agent_id') {
            selectGroup = `su.agent_id as grouping_id, MAX(u.first_name || ' ' || u.last_name) as grouping_name`;
            joinGroup = `JOIN users u ON su.agent_id = u.id`;
            groupByClause = `GROUP BY su.agent_id`;
        } else if (groupBy === 'manager_id') {
            selectGroup = `su.manager_id as grouping_id, MAX(m.first_name || ' ' || m.last_name) as grouping_name`;
            joinGroup = `LEFT JOIN users m ON su.manager_id = m.id`;
            groupByClause = `GROUP BY su.manager_id`;
        } else if (groupBy === 'organization_id') {
            selectGroup = `su.organization_id as grouping_id, MAX(o.name) as grouping_name`;
            joinGroup = `LEFT JOIN organizations o ON su.organization_id = o.id`;
            groupByClause = `GROUP BY su.organization_id`;
        } else {
            selectGroup = `'global' as grouping_id, 'Global' as grouping_name`;
            groupByClause = ``;
        }

        let spendDateFilter = '';
        if (filters.issue_date_from) {
            spendDateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date >= $${params.indexOf(filters.issue_date_from) + 1}::date`;
        }
        if (filters.issue_date_to) {
            spendDateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date <= $${params.indexOf(filters.issue_date_to) + 1}::date`;
        }

        const query = `
            ${this.getScopeCte(user, scopeType, params)},
            policy_metrics AS (
                SELECT 
                    p.agent_id,
                    COUNT(p.id) as issued_policies,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END) as active_policies,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '30 days' THEN 1 END) as eligible_30,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '30 days' THEN 1 END) as retained_30,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '60 days' THEN 1 END) as eligible_60,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '60 days' THEN 1 END) as retained_60,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '90 days' THEN 1 END) as eligible_90,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '90 days' THEN 1 END) as retained_90,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '6 months' THEN 1 END) as eligible_6m,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '6 months' THEN 1 END) as retained_6m,
                    
                    COUNT(CASE WHEN p.retention_status = 'LAPSED' THEN 1 END) as early_lapse_count,
                    COUNT(CASE WHEN p.reinstatement_date IS NOT NULL THEN 1 END) as reinstatement_count

                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY p.agent_id
            ),
            commission_metrics AS (
                SELECT 
                    pc.agent_id,
                    SUM(COALESCE(pc.estimated_commission, 0)) as gross_commission,
                    SUM(CASE WHEN pc.commission_status = 'PAID' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission,
                    SUM(CASE WHEN pc.commission_status = 'PENDING' THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as pending_commission_amount,
                    SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as status_chargeback_amount,
                    SUM(COALESCE(pc.agency_net_override_spread, 0)) as override_spread_generated
                FROM policy_commissions pc
                INNER JOIN policies p ON pc.policy_id = p.id
                INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY pc.agent_id
            ),
            accounting_metrics AS (
                SELECT
                    cc.agent_id,
                    SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as accounting_reversal_amount,
                    SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as accounting_recovery_amount
                FROM chargeback_cases cc
                JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                GROUP BY cc.agent_id
            ),
            ad_spend_metrics AS (
                SELECT 
                    sa.agent_id,
                    SUM(COALESCE(sa.allocated_amount, 0)) as allocated_ad_spend
                FROM spend_allocations sa
                INNER JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                INNER JOIN scoped_users su ON sa.agent_id = su.agent_id
                WHERE 1=1 ${spendDateFilter}
                GROUP BY sa.agent_id
            ),
            payout_exposure_metrics AS (
                SELECT 
                    pbi.payee_user_id as agent_id,
                    SUM(CASE WHEN pbi.status IN ('APPROVED', 'PARTIALLY_PAID') THEN COALESCE(pbi.approved_amount, 0) - COALESCE(pbi.paid_amount, 0) ELSE 0 END) as unpaid_payout_exposure,
                    SUM(CASE WHEN pbi.status = 'PARTIALLY_PAID' THEN COALESCE(pbi.paid_amount, 0) ELSE 0 END) as partial_payout_exposure,
                    SUM(COALESCE(pbi.variance_amount, 0)) as variance_exposure
                FROM payout_batch_items pbi
                INNER JOIN scoped_users su ON pbi.payee_user_id = su.agent_id
                WHERE pbi.status NOT IN ('CANCELLED', 'DRAFT')
                GROUP BY pbi.payee_user_id
            )
            SELECT 
                ${selectGroup},
                
                SUM(COALESCE(pm.issued_policies, 0))::int as issued_policies,
                SUM(COALESCE(pm.active_policies, 0))::int as active_policies,
                
                SUM(COALESCE(pm.eligible_30, 0))::int as eligible_30,
                SUM(COALESCE(pm.retained_30, 0))::int as retained_30,
                SUM(COALESCE(pm.eligible_60, 0))::int as eligible_60,
                SUM(COALESCE(pm.retained_60, 0))::int as retained_60,
                SUM(COALESCE(pm.eligible_90, 0))::int as eligible_90,
                SUM(COALESCE(pm.retained_90, 0))::int as retained_90,
                SUM(COALESCE(pm.eligible_6m, 0))::int as eligible_6m,
                SUM(COALESCE(pm.retained_6m, 0))::int as retained_6m,
                SUM(COALESCE(pm.early_lapse_count, 0))::int as early_lapse_count,
                SUM(COALESCE(pm.reinstatement_count, 0))::int as reinstatement_count,

                SUM(COALESCE(cm.gross_commission, 0))::numeric(12,2) as gross_commission,
                SUM(COALESCE(cm.paid_commission, 0))::numeric(12,2) as paid_commission,
                SUM(COALESCE(cm.pending_commission_amount, 0))::numeric(12,2) as pending_commission_amount,
                SUM(COALESCE(cm.status_chargeback_amount, 0))::numeric(12,2) as status_chargeback_amount,
                SUM(COALESCE(acm.accounting_reversal_amount, 0))::numeric(12,2) as accounting_reversal_amount,
                SUM(COALESCE(cm.override_spread_generated, 0))::numeric(12,2) as override_spread_generated,

                SUM(COALESCE(pem.unpaid_payout_exposure, 0))::numeric(12,2) as unpaid_payout_exposure,
                SUM(COALESCE(pem.partial_payout_exposure, 0))::numeric(12,2) as partial_payout_exposure,
                SUM(COALESCE(pem.variance_exposure, 0))::numeric(12,2) as variance_exposure,

                SUM(COALESCE(am.allocated_ad_spend, 0))::numeric(12,2) as allocated_ad_spend,
                
                (SUM(COALESCE(cm.gross_commission, 0)) - SUM(COALESCE(acm.accounting_reversal_amount, 0)) + SUM(COALESCE(acm.accounting_recovery_amount, 0)))::numeric(12,2) as net_after_chargebacks,
                (SUM(COALESCE(cm.gross_commission, 0)) - SUM(COALESCE(acm.accounting_reversal_amount, 0)) + SUM(COALESCE(acm.accounting_recovery_amount, 0)) - SUM(COALESCE(am.allocated_ad_spend, 0)))::numeric(12,2) as net_after_chargebacks_and_ad_spend,
                
                CASE WHEN SUM(COALESCE(pm.issued_policies, 0)) > 0 
                     THEN (SUM(COALESCE(am.allocated_ad_spend, 0)) / SUM(COALESCE(pm.issued_policies, 0)))::numeric(12,2) 
                     ELSE 0.00 END as cpa_issued

            FROM scoped_users su
            ${joinGroup}
            LEFT JOIN policy_metrics pm ON su.agent_id = pm.agent_id
            LEFT JOIN commission_metrics cm ON su.agent_id = cm.agent_id
            LEFT JOIN ad_spend_metrics am ON su.agent_id = am.agent_id
            LEFT JOIN payout_exposure_metrics pem ON su.agent_id = pem.agent_id
            LEFT JOIN accounting_metrics acm ON su.agent_id = acm.agent_id
            
            ${groupByClause}
            ORDER BY net_after_chargebacks_and_ad_spend DESC NULLS LAST
        `;

        return { query, params };
    }

    public static async getHierarchyOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'global');
        const res = await pool.query(query, params);
        return res.rows[0] || null;
    }

    public static async getProducerEconomics(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'agent_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getManagerRollups(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'manager_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getAgencyRollups(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'organization_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getCarrierRollups(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const params: any[] = [];
        let dateFilter = '';
        if (filters.issue_date_from) {
            params.push(filters.issue_date_from);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date >= $${params.length}::date`;
        }
        if (filters.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date <= $${params.length}::date`;
        }

        const query = `
            ${this.getScopeCte(user, scopeType, params)},
            policy_metrics AS (
                SELECT 
                    p.carrier_id,
                    COUNT(p.id) as issued_policies,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END) as active_policies,
                    COUNT(CASE WHEN p.retention_status = 'LAPSED' THEN 1 END) as early_lapse_count,
                    COUNT(CASE WHEN p.reinstatement_date IS NOT NULL THEN 1 END) as reinstatement_count
                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY p.carrier_id
            ),
            commission_metrics AS (
                SELECT 
                    p.carrier_id,
                    SUM(COALESCE(pc.estimated_commission, 0)) as gross_commission,
                    SUM(CASE WHEN pc.commission_status = 'PAID' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission,
                    SUM(CASE WHEN pc.commission_status = 'PENDING' THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as pending_commission_amount,
                    SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as status_chargeback_amount,
                    SUM(COALESCE(pc.agency_net_override_spread, 0)) as override_spread_generated
                FROM policy_commissions pc
                INNER JOIN policies p ON pc.policy_id = p.id
                INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY p.carrier_id
            ),
            accounting_metrics AS (
                SELECT
                    p.carrier_id,
                    SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as accounting_reversal_amount,
                    SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as accounting_recovery_amount
                FROM chargeback_cases cc
                JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                INNER JOIN policies p ON cc.policy_id = p.id
                INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                GROUP BY p.carrier_id
            )
            SELECT 
                c.id as grouping_id,
                c.name as grouping_name,
                COALESCE(pm.issued_policies, 0)::int as issued_policies,
                COALESCE(pm.active_policies, 0)::int as active_policies,
                COALESCE(pm.early_lapse_count, 0)::int as early_lapse_count,
                COALESCE(pm.reinstatement_count, 0)::int as reinstatement_count,
                COALESCE(cm.gross_commission, 0)::numeric(12,2) as gross_commission,
                COALESCE(cm.paid_commission, 0)::numeric(12,2) as paid_commission,
                COALESCE(cm.pending_commission_amount, 0)::numeric(12,2) as pending_commission_amount,
                COALESCE(cm.status_chargeback_amount, 0)::numeric(12,2) as status_chargeback_amount,
                COALESCE(acm.accounting_reversal_amount, 0)::numeric(12,2) as accounting_reversal_amount,
                COALESCE(cm.override_spread_generated, 0)::numeric(12,2) as override_spread_generated,
                (COALESCE(cm.gross_commission, 0) - COALESCE(acm.accounting_reversal_amount, 0) + COALESCE(acm.accounting_recovery_amount, 0))::numeric(12,2) as net_after_chargebacks
            FROM carriers c
            INNER JOIN policy_metrics pm ON c.id = pm.carrier_id
            LEFT JOIN commission_metrics cm ON c.id = cm.carrier_id
            LEFT JOIN accounting_metrics acm ON c.id = acm.carrier_id
            ORDER BY net_after_chargebacks DESC NULLS LAST
        `;
        const res = await pool.query(query, params);
        return res.rows;
    }
    
    public static async getOverrideEconomics(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        return this.getManagerRollups(user, filters, scopeType);
    }

    public static async getChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        return this.getProducerEconomics(user, filters, scopeType);
    }
}
```

## app/api/applications/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { uuidParamSchema } from '@/lib/validators/shared';
import { updateApplicationSchema } from '@/lib/validators/applications';
import { getApplicationService, updateApplicationService } from '@/lib/services/applications.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.applications.readOwn);

        const parseResult = uuidParamSchema.safeParse(params);
        if (!parseResult.success) {
             return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        const data = await getApplicationService(user, parseResult.data.id);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.applications.update);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) {
             return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            const { pool } = await import('@/lib/db/pool');
            const { rows } = await pool.query('SELECT agent_id FROM applications WHERE id = $1', [idParse.data.id]);
            if (!rows.length || rows[0].agent_id !== user.id) {
                return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.FORBIDDEN, message: 'You do not own this application.' } }, { status: 403 });
            }
        }

        const body = await req.json();
        const parseResult = updateApplicationSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await updateApplicationService(user, idParse.data.id, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
```

## app/api/policies/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { uuidParamSchema } from '@/lib/validators/shared';
import { updatePolicySchema } from '@/lib/validators/policies';
import { updatePolicyService, getPolicyService } from '@/lib/services/policies.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 }); }

        const data = await getPolicyService(user, idParse.data.id);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 }); }

        const body = await req.json();
        const parseResult = updatePolicySchema.safeParse(body);
        
        if (!parseResult.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } }, { status: 400 }); }

        const data = await updatePolicyService(user, idParse.data.id, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}```

## app/api/documents/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getDocumentDetail, archiveDocument } from '@/lib/services/document.service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        // Determine allowed org scope
        // For now, if you have the ID, you can view it IF it belongs to your org
        const doc = await getDocumentDetail(params.id, user.role === 'ADMIN' || user.role === 'OPS' ? (user.organization_id || '') /* Admin bypass handled below */ : user.organization_id!);
        
        if (!doc) {
            // Check if admin bypass
            if (user.role === 'ADMIN' || user.role === 'OPS') {
                 const { pool } = await import('@/lib/db/pool');
                 const { rows } = await pool.query(`SELECT d.*, u.first_name as uploader_first, u.last_name as uploader_last FROM documents d JOIN users u ON d.uploaded_by = u.id WHERE d.id = $1`, [params.id]);
                 if (rows.length) return NextResponse.json({ ok: true, data: rows[0] });
            }
            return NextResponse.json({ ok: false, error: { message: 'Document not found or access denied.' } }, { status: 404 });
        }

        return NextResponse.json({ ok: true, data: doc });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const body = await req.json();

        // ORG_AGENTs cannot archive documents
        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Agents cannot archive documents.' } }, { status: 403 });
        }

        if (body.action === 'ARCHIVE') {
             const doc = await archiveDocument(params.id, user.id, user.organization_id!);
             return NextResponse.json({ ok: true, data: doc });
        }

        return NextResponse.json({ ok: false, error: { message: 'Unknown action' } }, { status: 400 });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
```

## app/api/communications/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;

        const { rows } = await pool.query(`
            SELECT c.*, u.first_name || ' ' || u.last_name as created_by_name
            FROM communications c
            JOIN users u ON c.created_by_user_id = u.id
            WHERE c.id = $1
        `, [id]);

        if (rows.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'Communication not found' } }, { status: 404 });
        }

        const comm = rows[0];

        // Permission check
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (comm.organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized' } }, { status: 403 });
            }
            if (user.membership_role === 'ORG_AGENT' && comm.created_by_user_id !== user.id) {
                // If it's not their communication, they might have access via linked entity,
                // but direct detail fetch isn't allowed unless they own it, or they go through the entity route.
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized to view direct communication' } }, { status: 403 });
            }
        }

        return NextResponse.json({ ok: true, data: comm });
    } catch (error: any) {
        console.error('Get Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}

export async function PATCH(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;
        const body = await req.json();

        const { rows: current } = await pool.query(`SELECT organization_id, created_by_user_id FROM communications WHERE id = $1`, [id]);
        if (current.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'Communication not found' } }, { status: 404 });
        }

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (current[0].organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized org' } }, { status: 403 });
            }
            if (user.membership_role === 'ORG_AGENT' && current[0].created_by_user_id !== user.id) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized agent' } }, { status: 403 });
            }
        }

        const updates: string[] = [];
        const values: any[] = [];
        let idx = 1;

        if (body.subject !== undefined) {
            updates.push(`subject = $${idx++}`);
            values.push(body.subject);
        }
        if (body.body !== undefined) {
            updates.push(`body = $${idx++}`);
            values.push(body.body);
        }
        if (body.summary !== undefined) {
            updates.push(`summary = $${idx++}`);
            values.push(body.summary);
        }
        if (body.outcome !== undefined) {
            updates.push(`outcome = $${idx++}`);
            values.push(body.outcome);
        }
        if (body.status !== undefined) {
            updates.push(`status = $${idx++}`);
            values.push(body.status);
        }

        if (updates.length === 0) {
            return NextResponse.json({ ok: true });
        }

        updates.push(`updated_at = NOW()`);
        values.push(id);

        const { rows } = await pool.query(`
            UPDATE communications
            SET ${updates.join(', ')}
            WHERE id = $${idx}
            RETURNING *
        `, values);

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'COMMUNICATION_UPDATED', 'COMMUNICATION', $2, $3)
        `, [user.id, id, JSON.stringify({ updates: body })]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        console.error('Update Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
```

## app/api/notes/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { uuidParamSchema } from '@/lib/validators/shared';
import { updateNoteSchema } from '@/lib/validators/notes';
import { updateNoteService } from '@/lib/services/notes.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


// For brevity mapping the exact structure of [id] patch routines consistently
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 }); }

        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            const { pool } = await import('@/lib/db/pool');
            const { rows } = await pool.query('SELECT author_id FROM notes WHERE id = $1', [idParse.data.id]);
            if (!rows.length || rows[0].author_id !== user.id) {
                return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.FORBIDDEN, message: 'You do not own this note.' } }, { status: 403 });
            }
        }

        const body = await req.json();
        const parseResult = updateNoteSchema.safeParse(body);
        
        if (!parseResult.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } }, { status: 400 }); }

        const data = await updateNoteService(user, idParse.data.id, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}```

## app/api/tasks/[id]/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { assignTask, updateTaskStatus, TaskStatus } from '@/lib/services/task.service';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const taskId = params.id;
        const body = await request.json();

        // Check if task exists and we have permissions
        const { rows: existing } = await pool.query(`SELECT * FROM tasks WHERE id = $1`, [taskId]);
        if (!existing.length) return NextResponse.json({ ok: false, error: { message: 'Task not found' } }, { status: 404 });
        const task = existing[0];

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role === 'ORG_AGENT') {
                if (task.assigned_user_id !== user.id && task.created_by_user_id !== user.id) {
                    return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
                }
            } else {
                if (task.organization_id !== user.organization_id) {
                    return NextResponse.json({ ok: false, error: { message: 'Cross-organization modification denied.' } }, { status: 403 });
                }
            }
        }

        let result;
        if (body.action === 'ASSIGN') {
            if (user.membership_role === 'ORG_AGENT' && body.assigned_user_id !== user.id) {
                return NextResponse.json({ ok: false, error: { message: 'Agents can only assign to themselves.' } }, { status: 403 });
            }
            result = await assignTask(taskId, body.assigned_user_id, user.id);
        } else if (body.action === 'UPDATE_STATUS') {
            result = await updateTaskStatus(taskId, body.status as TaskStatus, user.id, body.note);
        } else {
            return NextResponse.json({ ok: false, error: { message: 'Invalid action' } }, { status: 400 });
        }

        return NextResponse.json({ ok: true, data: result });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}```

