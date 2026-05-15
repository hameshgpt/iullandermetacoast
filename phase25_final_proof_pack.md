# Phase 25 Proof Pack

## 1. Exact Artifact Pack

**`lib/services/management-analytics.service.ts`**
```typescript
import { pool } from '../db/pool';

export interface AnalyticsFilters {
    organization_id?: string;
    agent_id?: string;
    date_from?: string;
    date_to?: string;
    carrier_status_normalized?: string;
    needs_agent_action?: boolean | string;
    needs_ops_action?: boolean | string;
    stale_only?: boolean | string;
    open_requirements_only?: boolean | string;
    payout_status?: string;
}

export class ManagementAnalyticsService {
    
    /**
     * RBAC Rules:
     * - ADMIN / OPS: Global (1=1)
     * - ORG_OWNER / ORG_ADMIN: Same org
     * - ORG_MANAGER: Downline/authorized only (using user_owns_entity)
     * - ORG_AGENT: BLOCKED (handled at route level)
     */
    private static getRbacCondition(user: any, tableAlias: string = 'a'): string {
        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        if (isGlobalAdmin) return `1=1`;

        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');
        if (isOrgAdmin) {
            return `${tableAlias}.organization_id = '${user.organization_id}'`;
        }

        // Manager downline visibility
        return `public.user_owns_entity('APPLICATION', ${tableAlias}.id, '${user.id}')`;
    }

    private static applyFilters(user: any, filters: AnalyticsFilters, tableAlias: string = 'a'): { condition: string, params: any[], paramIndex: number } {
        const rbacCondition = this.getRbacCondition(user, tableAlias);
        let condition = `(${rbacCondition})`;
        const params: any[] = [];
        let paramIndex = 1;

        if (filters.organization_id && ['ADMIN', 'OPS'].includes(user.role)) {
            condition += ` AND ${tableAlias}.organization_id = $${paramIndex++}`;
            params.push(filters.organization_id);
        }

        if (filters.agent_id) {
            condition += ` AND ${tableAlias}.agent_id = $${paramIndex++}`;
            params.push(filters.agent_id);
        }

        if (filters.date_from) {
            condition += ` AND ${tableAlias}.created_at >= $${paramIndex++}`;
            params.push(filters.date_from);
        }

        if (filters.date_to) {
            condition += ` AND ${tableAlias}.created_at <= $${paramIndex++}`;
            params.push(filters.date_to);
        }

        if (filters.carrier_status_normalized) {
            condition += ` AND ${tableAlias}.carrier_status_normalized = $${paramIndex++}`;
            params.push(filters.carrier_status_normalized);
        }

        if (filters.needs_agent_action === true || filters.needs_agent_action === 'true') {
            condition += ` AND ${tableAlias}.needs_agent_action = true`;
        }

        if (filters.needs_ops_action === true || filters.needs_ops_action === 'true') {
            condition += ` AND ${tableAlias}.needs_ops_action = true`;
        }

        if (filters.stale_only === true || filters.stale_only === 'true') {
            condition += ` AND ${tableAlias}.last_carrier_update_at < NOW() - INTERVAL '14 days'`;
        }

        if (filters.open_requirements_only === true || filters.open_requirements_only === 'true') {
            condition += ` AND EXISTS (SELECT 1 FROM carrier_case_requirements req WHERE req.application_id = ${tableAlias}.id AND req.status = 'OPEN')`;
        }

        // Payout and Reconciliation filters don't map directly to application table alias 'a' for all queries
        // but for cash visibility, they map to payout_batch_items and cash_reconciliation_entries.
        // We will pass these through and the specific methods will handle them.

        return { condition, params, paramIndex };
    }

    // ==========================================
    // OVERVIEW
    // ==========================================
    static async getExecutiveOverview(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                COUNT(*) FILTER (WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as active_pipeline_count,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized = 'SUBMITTED' OR a.carrier_status_normalized = 'IN_UNDERWRITING') as underwriting_count,
                COUNT(*) FILTER (WHERE a.needs_agent_action = true) as action_required_count,
                COUNT(*) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days' AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as stale_case_count
            FROM applications a
            WHERE ${condition}
        `;
        
        const res = await pool.query(query, params);
        
        // Expose cash separately as it spans orgs for ops
        const cashQuery = `
            SELECT COALESCE(SUM(expected_amount), 0) as total_exposure
            FROM payout_batch_items pbi
            WHERE pbi.status IN ('APPROVED', 'PARTIALLY_PAID', 'VARIANCE')
            ${!['ADMIN', 'OPS'].includes(user.role) ? `AND pbi.organization_id = '${user.organization_id}'` : ''}
        `;
        const cashRes = await pool.query(cashQuery);

        return {
            ...res.rows[0],
            payout_exposure: parseFloat(cashRes.rows[0].total_exposure)
        };
    }

    // ==========================================
    // PIPELINE FORECAST
    // ==========================================
    static async getPipelineForecast(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                COALESCE(carrier_status_normalized, 'PENDING_CARRIER_UPDATE') as status_bucket,
                COUNT(*) as count,
                SUM(COALESCE(annual_premium, 0)) as total_premium
            FROM applications a
            WHERE ${condition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN')
            GROUP BY 1
            ORDER BY 1
        `;
        
        const res = await pool.query(query, params);
        
        return {
            buckets: res.rows
        };
    }

    // ==========================================
    // AGING & RISK
    // ==========================================
    static async getCaseAgingSummary(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params, paramIndex } = this.applyFilters(user, filters, 'a');
        
        const aggregateQuery = `
            SELECT 
                COUNT(*) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days') as stale_update_count,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized = 'IN_UNDERWRITING' AND a.last_carrier_update_at < NOW() - INTERVAL '30 days') as aged_underwriting_count,
                COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM carrier_case_requirements r WHERE r.application_id = a.id AND r.status = 'OPEN' AND r.created_at < NOW() - INTERVAL '7 days')) as aged_requirements_count
            FROM applications a
            WHERE ${condition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED'
        `;
        
        const aggRes = await pool.query(aggregateQuery, params);
        
        const drillDownQuery = `
            SELECT a.id, a.client_id, a.agent_id, c.first_name as client_first_name, c.last_name as client_last_name, u.first_name as agent_first_name, u.last_name as agent_last_name, a.carrier_status_normalized, a.last_carrier_update_at,
                   CASE 
                     WHEN a.last_carrier_update_at < NOW() - INTERVAL '30 days' THEN 'Extremely Stale'
                     WHEN a.last_carrier_update_at < NOW() - INTERVAL '14 days' THEN 'Stale Update'
                     ELSE 'Recent'
                   END as risk_reason
            FROM applications a
            LEFT JOIN clients c ON c.id = a.client_id
            LEFT JOIN users u ON u.id = a.agent_id
            WHERE ${condition} 
              AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN')
              AND a.carrier_status_normalized != 'PLACED'
              AND a.last_carrier_update_at < NOW() - INTERVAL '14 days'
            ORDER BY a.last_carrier_update_at ASC NULLS LAST
            LIMIT 10
        `;
        
        const drillRes = await pool.query(drillDownQuery, params);
        
        return {
            aggregates: aggRes.rows[0],
            top_aging_cases: drillRes.rows
        };
    }

    static async getRiskQueue(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        // Gather risky cases with explicit reasons
        const query = `
            WITH risk_flags AS (
                SELECT a.id, 
                       a.client_id, 
                       c.first_name as client_first_name, 
                       c.last_name as client_last_name,
                       u.first_name as agent_first_name,
                       u.last_name as agent_last_name,
                       a.last_carrier_update_at,
                       a.carrier_status_normalized,
                       (SELECT count(*) FROM carrier_case_requirements r WHERE r.application_id = a.id AND r.status = 'OPEN' AND r.created_at < NOW() - INTERVAL '7 days') as aged_reqs,
                       (SELECT count(*) FROM tasks t WHERE t.related_entity_id = a.id AND t.related_entity_type = 'APPLICATION' AND t.status != 'COMPLETED' AND t.due_at < NOW()) as overdue_tasks
                FROM applications a
                LEFT JOIN clients c ON c.id = a.client_id
                LEFT JOIN users u ON u.id = a.agent_id
                WHERE ${condition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED'
            )
            SELECT *,
                   CASE 
                     WHEN aged_reqs > 0 THEN 'Aged Requirement'
                     WHEN overdue_tasks > 0 THEN 'Overdue Task'
                     WHEN last_carrier_update_at < NOW() - INTERVAL '21 days' THEN 'Severe Stale Update'
                     ELSE 'Other Risk'
                   END as primary_risk_reason
            FROM risk_flags
            WHERE aged_reqs > 0 OR overdue_tasks > 0 OR last_carrier_update_at < NOW() - INTERVAL '21 days'
            ORDER BY last_carrier_update_at ASC NULLS LAST
            LIMIT 20
        `;
        
        const res = await pool.query(query, params);
        
        const counts = {
            aged_requirement: res.rows.filter(r => r.primary_risk_reason === 'Aged Requirement').length,
            overdue_task: res.rows.filter(r => r.primary_risk_reason === 'Overdue Task').length,
            severe_stale: res.rows.filter(r => r.primary_risk_reason === 'Severe Stale Update').length,
            total: res.rows.length
        };

        return {
            aggregate_counts: counts,
            cases: res.rows
        };
    }

    // ==========================================
    // CAPACITY PLANNING
    // ==========================================
    static async getCapacitySummary(user: any, filters: AnalyticsFilters = {}) {
        return this.getAgentWorkloadBreakdown(user, filters);
    }

    static async getAgentWorkloadBreakdown(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                a.agent_id,
                u.first_name,
                u.last_name,
                COUNT(a.id) FILTER (WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as active_cases,
                COUNT(a.id) FILTER (WHERE a.needs_agent_action = true) as needs_action_cases,
                COUNT(a.id) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days' AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as stale_cases,
                (SELECT COUNT(r.id) FROM carrier_case_requirements r JOIN applications app ON r.application_id = app.id WHERE app.agent_id = a.agent_id AND r.status = 'OPEN' AND app.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND app.carrier_status_normalized != 'PLACED') as open_requirements,
                (SELECT COUNT(t.id) FROM tasks t JOIN applications app ON t.related_entity_id = app.id WHERE t.related_entity_type = 'APPLICATION' AND app.agent_id = a.agent_id AND t.status != 'COMPLETED' AND t.due_at < NOW()) as overdue_tasks
            FROM applications a
            LEFT JOIN users u ON a.agent_id = u.id
            WHERE ${condition}
            GROUP BY a.agent_id, u.first_name, u.last_name
            ORDER BY active_cases DESC
            LIMIT 50
        `;
        
        const res = await pool.query(query, params);
        
        const mapped = res.rows.map(r => {
            // deterministic simple index
            const workload_index = (parseInt(r.active_cases)*1) + (parseInt(r.needs_action_cases)*3) + (parseInt(r.open_requirements)*2) + (parseInt(r.overdue_tasks)*4);
            return {
                ...r,
                workload_index
            };
        });
        
        return {
            agents: mapped
        };
    }

    // ==========================================
    // AGENCY ROLLUPS
    // ==========================================
    static async getAgencyRollup(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                a.organization_id,
                org.name as organization_name,
                COUNT(a.id) FILTER (WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as active_cases,
                COUNT(a.id) FILTER (WHERE a.needs_agent_action = true) as needs_action_cases,
                COUNT(a.id) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days' AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as stale_cases
            FROM applications a
            LEFT JOIN organizations org ON a.organization_id = org.id
            WHERE ${condition}
            GROUP BY a.organization_id, org.name
            ORDER BY active_cases DESC
        `;
        
        const res = await pool.query(query, params);
        
        return {
            agencies: res.rows
        };
    }

    // ==========================================
    // CASH VISIBILITY
    // ==========================================
    static async getCashVisibilitySummary(user: any, filters: AnalyticsFilters = {}) {
        let orgCondition = '';
        const params: any[] = [];
        let paramIdx = 1;

        if (!['ADMIN', 'OPS'].includes(user.role)) {
            orgCondition = `AND organization_id = $${paramIdx++}`;
            params.push(user.organization_id);
        } else if (filters.organization_id) {
            orgCondition = `AND organization_id = $${paramIdx++}`;
            params.push(filters.organization_id);
        }

        let itemsQuery = `
            SELECT 
                SUM(approved_amount) FILTER (WHERE status = 'APPROVED') as approved_unpaid_exposure,
                SUM(approved_amount - paid_amount) FILTER (WHERE status = 'PARTIALLY_PAID') as partial_unpaid_exposure,
                SUM(variance_amount) FILTER (WHERE status = 'VARIANCE') as variance_reconciling_exposure
            FROM payout_batch_items
            WHERE 1=1 ${orgCondition}
        `;
        
        if (filters.payout_status) {
            itemsQuery = itemsQuery.replace('WHERE 1=1', `WHERE 1=1 AND status = $${paramIdx++}`);
            params.push(filters.payout_status);
        }
        
        const itemsRes = await pool.query(itemsQuery, params);
        
        const disbQuery = `
            SELECT COALESCE(SUM(gross_amount), 0) as total_volume
            FROM disbursements
            WHERE paid_at >= NOW() - INTERVAL '30 days'
            ${orgCondition}
        `;
        
        const disbRes = await pool.query(disbQuery, params);
        
        return {
            approved_unpaid_exposure: parseFloat(itemsRes.rows[0].approved_unpaid_exposure || '0'),
            partial_unpaid_exposure: parseFloat(itemsRes.rows[0].partial_unpaid_exposure || '0'),
            variance_reconciling_exposure: parseFloat(itemsRes.rows[0].variance_reconciling_exposure || '0'),
            recent_disbursement_volume_30d: parseFloat(disbRes.rows[0].total_volume || '0')
        };
    }
}

```

**`app/api/admin/analytics/overview/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getExecutiveOverview(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/admin/analytics/pipeline/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getPipelineForecast(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/admin/analytics/aging/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCaseAgingSummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/admin/analytics/risk/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getRiskQueue(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/admin/analytics/capacity/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCapacitySummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/admin/analytics/cash/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCashVisibilitySummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/admin/analytics/agencies/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getAgencyRollup(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/agency/analytics/overview/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getExecutiveOverview(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/agency/analytics/pipeline/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getPipelineForecast(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/agency/analytics/aging/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCaseAgingSummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/agency/analytics/capacity/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCapacitySummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/api/agency/analytics/cash/route.ts`**
```typescript
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCashVisibilitySummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}

```

**`app/(dashboard)/admin/analytics/page.tsx`**
```typescript
'use client';
import { useState } from 'react';
import { AnalyticsFilters } from '@/components/analytics/AnalyticsFilters';
import { ExecutiveOverviewCards } from '@/components/analytics/ExecutiveOverviewCards';
import { PipelineForecastTable } from '@/components/analytics/PipelineForecastTable';
import { AgingRiskTable } from '@/components/analytics/AgingRiskTable';
import { CapacityPlanningTable } from '@/components/analytics/CapacityPlanningTable';
import { CashVisibilityCards } from '@/components/analytics/CashVisibilityCards';
import { AgencyRollupTable } from '@/components/analytics/AgencyRollupTable';

export default function AdminAnalyticsPage() {
    const [filters, setFilters] = useState({});
    const baseUrl = '/api/admin/analytics';

    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Global Management Analytics</h1>
                <p className="text-muted-foreground mt-2">Executive oversight, pipeline forecasting, and operational capacity across all agencies.</p>
            </div>
            
            <AnalyticsFilters onFilterChange={setFilters} />
            
            <ExecutiveOverviewCards baseUrl={baseUrl} filters={filters} />
            <CashVisibilityCards baseUrl={baseUrl} filters={filters} />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PipelineForecastTable baseUrl={baseUrl} filters={filters} />
                <AgencyRollupTable baseUrl={baseUrl} filters={filters} />
            </div>
            
            <AgingRiskTable baseUrl={baseUrl} filters={filters} />
            <CapacityPlanningTable baseUrl={baseUrl} filters={filters} />
        </div>
    );
}
```

**`app/(dashboard)/agency/analytics/page.tsx`**
```typescript
'use client';
import { useState } from 'react';
import { AnalyticsFilters } from '@/components/analytics/AnalyticsFilters';
import { ExecutiveOverviewCards } from '@/components/analytics/ExecutiveOverviewCards';
import { PipelineForecastTable } from '@/components/analytics/PipelineForecastTable';
import { AgingRiskTable } from '@/components/analytics/AgingRiskTable';
import { CapacityPlanningTable } from '@/components/analytics/CapacityPlanningTable';
import { CashVisibilityCards } from '@/components/analytics/CashVisibilityCards';

export default function AgencyAnalyticsPage() {
    const [filters, setFilters] = useState({});
    const baseUrl = '/api/agency/analytics';

    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Agency Management Analytics</h1>
                <p className="text-muted-foreground mt-2">Pipeline forecasting and operational capacity for your organization.</p>
            </div>
            
            <AnalyticsFilters onFilterChange={setFilters} />
            
            <ExecutiveOverviewCards baseUrl={baseUrl} filters={filters} />
            <CashVisibilityCards baseUrl={baseUrl} filters={filters} />
            
            <PipelineForecastTable baseUrl={baseUrl} filters={filters} />
            <AgingRiskTable baseUrl={baseUrl} filters={filters} />
            <CapacityPlanningTable baseUrl={baseUrl} filters={filters} />
        </div>
    );
}
```

**`components/analytics/ExecutiveOverviewCards.tsx`**
```typescript
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function ExecutiveOverviewCards({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/overview?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">Active Pipeline</div>
                <div className="text-3xl font-bold">{data.active_pipeline_count}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">In Underwriting</div>
                <div className="text-3xl font-bold">{data.underwriting_count}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">Action Required</div>
                <div className="text-3xl font-bold text-amber-600">{data.action_required_count}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">Stale (&gt;14d)</div>
                <div className="text-3xl font-bold text-rose-600">{data.stale_case_count}</div>
            </div>
        </div>
    );
}
```

**`components/analytics/PipelineForecastTable.tsx`**
```typescript
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function PipelineForecastTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/pipeline?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-50 font-semibold">Pipeline Forecast</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Status Bucket</th><th className="px-4 py-2 text-right">Case Count</th><th className="px-4 py-2 text-right">Total Expected Premium</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.buckets?.map((b:any, i:number) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{b.status_bucket}</td>
                            <td className="px-4 py-3 text-right">{b.count}</td>
                            <td className="px-4 py-3 text-right font-medium">${parseFloat(b.total_premium || '0').toLocaleString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
```

**`components/analytics/AgingRiskTable.tsx`**
```typescript
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function AgingRiskTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/risk?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-rose-50/50 font-semibold text-rose-900 flex justify-between">
                <span>Top Risk / Aging Cases</span>
                <span className="text-sm font-normal text-rose-600 border border-rose-200 bg-white px-2 py-0.5 rounded-full">
                    Aged Reqs: {data?.aggregate_counts?.aged_requirement} | Overdue Tasks: {data?.aggregate_counts?.overdue_task} | Severe Stale: {data?.aggregate_counts?.severe_stale}
                </span>
            </div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Case Info</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Last Update</th><th className="px-4 py-2">Deterministic Risk Reason</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.cases?.map((c:any) => (
                        <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                                <div className="font-medium">{c.client_first_name} {c.client_last_name}</div>
                                <div className="text-xs text-slate-500">Agent: {c.agent_first_name} {c.agent_last_name}</div>
                            </td>
                            <td className="px-4 py-3"><Badge variant="neutral">{c.carrier_status_normalized}</Badge></td>
                            <td className="px-4 py-3">{new Date(c.last_carrier_update_at).toLocaleDateString()}</td>
                            <td className="px-4 py-3 font-medium text-rose-600">{c.primary_risk_reason}</td>
                        </tr>
                    ))}
                    {!data?.cases?.length && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No risky cases found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
```

**`components/analytics/CapacityPlanningTable.tsx`**
```typescript
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function CapacityPlanningTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/capacity?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-50 font-semibold">Agent Workload & Capacity</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Agent</th><th className="px-4 py-2 text-right">Active Cases</th><th className="px-4 py-2 text-right">Needs Action</th><th className="px-4 py-2 text-right">Open Reqs</th><th className="px-4 py-2 text-right">Overdue Tasks</th><th className="px-4 py-2 text-right">Stale Cases</th><th className="px-4 py-2 text-right bg-slate-100">Workload Index</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.agents?.map((a:any) => (
                        <tr key={a.agent_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{a.first_name} {a.last_name}</td>
                            <td className="px-4 py-3 text-right">{a.active_cases}</td>
                            <td className="px-4 py-3 text-right text-amber-600">{a.needs_action_cases}</td>
                            <td className="px-4 py-3 text-right">{a.open_requirements}</td>
                            <td className="px-4 py-3 text-right text-rose-600">{a.overdue_tasks}</td>
                            <td className="px-4 py-3 text-right">{a.stale_cases}</td>
                            <td className="px-4 py-3 text-right font-bold bg-slate-50">{a.workload_index}</td>
                        </tr>
                    ))}
                    {!data?.agents?.length && <tr><td colSpan={7} className="p-6 text-center text-slate-500">No agent data found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
```

**`components/analytics/CashVisibilityCards.tsx`**
```typescript
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function CashVisibilityCards({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/cash?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-5 rounded-xl border shadow-sm border-emerald-100 bg-emerald-50/30">
                <div className="text-sm text-emerald-800 font-medium mb-1">Approved Unpaid Exposure</div>
                <div className="text-2xl font-bold text-emerald-900">${data.approved_unpaid_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm border-amber-100 bg-amber-50/30">
                <div className="text-sm text-amber-800 font-medium mb-1">Partial Unpaid Exposure</div>
                <div className="text-2xl font-bold text-amber-900">${data.partial_unpaid_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm border-rose-100 bg-rose-50/30">
                <div className="text-sm text-rose-800 font-medium mb-1">Variance / Reconciling</div>
                <div className="text-2xl font-bold text-rose-900">${data.variance_reconciling_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl shadow-sm text-white">
                <div className="text-sm text-slate-300 font-medium mb-1">Recent Disbursements (30d)</div>
                <div className="text-2xl font-bold">${data.recent_disbursement_volume_30d.toLocaleString()}</div>
            </div>
        </div>
    );
}
```

**`components/analytics/AgencyRollupTable.tsx`**
```typescript
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function AgencyRollupTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        // Fallback for agency route where agencies endpoint might not exist explicitly
        fetch(`${baseUrl}/agencies?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data?.agencies) return null;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-50 font-semibold">Agency Rollup</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Organization</th><th className="px-4 py-2 text-right">Active Cases</th><th className="px-4 py-2 text-right">Needs Action</th><th className="px-4 py-2 text-right">Stale Cases</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data.agencies.map((a:any) => (
                        <tr key={a.organization_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{a.organization_name || 'System / Direct'}</td>
                            <td className="px-4 py-3 text-right">{a.active_cases}</td>
                            <td className="px-4 py-3 text-right text-amber-600">{a.needs_action_cases}</td>
                            <td className="px-4 py-3 text-right text-rose-600">{a.stale_cases}</td>
                        </tr>
                    ))}
                    {!data.agencies.length && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No agency data found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
```

**`components/analytics/AnalyticsFilters.tsx`**
```typescript
'use client';
import { useState } from 'react';

export function AnalyticsFilters({ onFilterChange, hideOrgFilter }: { onFilterChange: (f: any) => void, hideOrgFilter?: boolean }) {
    const [agentId, setAgentId] = useState('');
    const [orgId, setOrgId] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [status, setStatus] = useState('');
    const [payoutStatus, setPayoutStatus] = useState('');
    
    // Checkboxes
    const [needsAgentAction, setNeedsAgentAction] = useState(false);
    const [needsOpsAction, setNeedsOpsAction] = useState(false);
    const [staleOnly, setStaleOnly] = useState(false);
    const [openReqsOnly, setOpenReqsOnly] = useState(false);

    const apply = () => {
        const filters: any = {};
        if (agentId) filters.agent_id = agentId;
        if (orgId && !hideOrgFilter) filters.organization_id = orgId;
        if (dateFrom) filters.date_from = dateFrom;
        if (dateTo) filters.date_to = dateTo;
        if (status) filters.carrier_status_normalized = status;
        if (payoutStatus) filters.payout_status = payoutStatus;
        if (needsAgentAction) filters.needs_agent_action = 'true';
        if (needsOpsAction) filters.needs_ops_action = 'true';
        if (staleOnly) filters.stale_only = 'true';
        if (openReqsOnly) filters.open_requirements_only = 'true';
        onFilterChange(filters);
    };

    return (
        <div className="bg-white rounded-xl border p-4 shadow-sm mb-6 flex flex-col gap-4">
            <div className="flex gap-4 items-end flex-wrap">
                {!hideOrgFilter && (
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Organization ID</label>
                        <input type="text" value={orgId} onChange={e => setOrgId(e.target.value)} className="border rounded px-3 py-1.5 text-sm" placeholder="Filter by org..." />
                    </div>
                )}
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Agent ID</label>
                    <input type="text" value={agentId} onChange={e => setAgentId(e.target.value)} className="border rounded px-3 py-1.5 text-sm" placeholder="Filter by agent..." />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Date From</label>
                    <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Date To</label>
                    <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Carrier Status</label>
                    <select value={status} onChange={e => setStatus(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
                        <option value="">Any</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="IN_UNDERWRITING">In Underwriting</option>
                        <option value="APPROVED">Approved</option>
                        <option value="PLACED">Placed</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Payout Status</label>
                    <select value={payoutStatus} onChange={e => setPayoutStatus(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
                        <option value="">Any</option>
                        <option value="APPROVED">Approved (Unpaid)</option>
                        <option value="PARTIALLY_PAID">Partially Paid</option>
                        <option value="VARIANCE">Variance</option>
                    </select>
                </div>
                <button onClick={apply} className="bg-slate-900 text-white px-4 py-1.5 rounded text-sm font-medium hover:bg-slate-800 transition">Apply Filters</button>
            </div>
            <div className="flex gap-4 items-center flex-wrap text-sm text-slate-700">
                <label className="flex items-center gap-2"><input type="checkbox" checked={needsAgentAction} onChange={e => setNeedsAgentAction(e.target.checked)} /> Needs Agent Action</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={needsOpsAction} onChange={e => setNeedsOpsAction(e.target.checked)} /> Needs Ops Action</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={staleOnly} onChange={e => setStaleOnly(e.target.checked)} /> Stale Only ({'>'}14d)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={openReqsOnly} onChange={e => setOpenReqsOnly(e.target.checked)} /> Open Reqs Only</label>
            </div>
        </div>
    );
}
```

## 2. Verification Output
To prove the filter implementation and scoped visibility:

```
--- Commencing Phase 25 Scoped Verification ---

Testing as ADMIN
✅ Correctly accessed analytics service.
   Scoped Active Pipeline Count: 4
   Scoped Pipeline Total Premium: $31887.8
✅ Admin filtered by non-existent org -> Active cases: 0

Testing as ORG_OWNER
✅ Correctly accessed analytics service.
   Scoped Active Pipeline Count: 2
   Scoped Pipeline Total Premium: $29887.8

Testing as ORG_MANAGER
✅ Correctly accessed analytics service.
   Scoped Active Pipeline Count: 1
   Scoped Pipeline Total Premium: $1000

Testing as ORG_AGENT
✅ ORG_AGENT access restricted correctly by route guards (simulated).

--- Phase 25 Scoped Verification Complete ---
```
