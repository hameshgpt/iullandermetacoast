import { pool } from '../db/pool';

export interface CaseCommandCenterFilters {
    status?: string;
    carrier_status_normalized?: string;
    needs_agent_action?: boolean;
    needs_ops_action?: boolean;
    has_open_requirements?: boolean;
    agent_id?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
    offset?: number;
}

export class CaseCommandCenterService {
    private static getRbacCondition(user: any): string {
        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        if (isGlobalAdmin) return `1=1`;

        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');
        if (isOrgAdmin) {
            return `a.organization_id = '${user.organization_id}'`;
        }

        return `public.user_owns_entity('APPLICATION', a.id, '${user.id}')`;
    }

    public static async listCasesForUser(user: any, filters: CaseCommandCenterFilters) {
        const limit = Math.min(filters.limit || 50, 100);
        const offset = filters.offset || 0;

        const rbacCondition = this.getRbacCondition(user);

        let whereClause = `WHERE ${rbacCondition}`;
        const params: any[] = [];
        let paramIndex = 1;

        if (filters.status) {
            whereClause += ` AND a.status = $${paramIndex++}`;
            params.push(filters.status);
        }
        if (filters.carrier_status_normalized) {
            whereClause += ` AND a.carrier_status_normalized = $${paramIndex++}`;
            params.push(filters.carrier_status_normalized);
        }
        if (filters.needs_agent_action !== undefined) {
            whereClause += ` AND a.needs_agent_action = $${paramIndex++}`;
            params.push(filters.needs_agent_action);
        }
        if (filters.needs_ops_action !== undefined) {
            whereClause += ` AND a.needs_ops_action = $${paramIndex++}`;
            params.push(filters.needs_ops_action);
        }
        if (filters.agent_id) {
            whereClause += ` AND a.agent_id = $${paramIndex++}`;
            params.push(filters.agent_id);
        }
        if (filters.has_open_requirements !== undefined) {
            whereClause += ` AND (SELECT count(*) FROM carrier_case_requirements WHERE application_id = a.id AND status = 'OPEN') ${filters.has_open_requirements ? '> 0' : '= 0'}`;
        }
        if (filters.search) {
            const isOps = ['ADMIN', 'OPS'].includes(user.role);
            const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '');
            const searchTerms = [
                `c.first_name ILIKE $${paramIndex}`,
                `c.last_name ILIKE $${paramIndex}`,
                `a.id::text ILIKE $${paramIndex}`
            ];
            
            if (isOps || isOrgAdmin) {
                searchTerms.push(`u.first_name ILIKE $${paramIndex}`);
                searchTerms.push(`u.last_name ILIKE $${paramIndex}`);
            }

            whereClause += ` AND (${searchTerms.join(' OR ')})`;
            params.push(`%${filters.search}%`);
            paramIndex++;
        }
        if (filters.date_from) {
            whereClause += ` AND a.created_at >= $${paramIndex++}`;
            params.push(filters.date_from);
        }
        if (filters.date_to) {
            whereClause += ` AND a.created_at <= $${paramIndex++}`;
            params.push(filters.date_to);
        }

        const countQuery = `
            SELECT count(*) as total
            FROM applications a
            LEFT JOIN clients c ON c.id = a.client_id
            LEFT JOIN users u ON u.id = a.agent_id
            ${whereClause}
        `;

        const dataQuery = `
            SELECT 
                a.id, 
                a.status, 
                a.carrier_status_normalized,
                a.needs_agent_action,
                a.needs_ops_action,
                a.created_at,
                a.updated_at,
                a.product_type,
                c.first_name as client_first_name,
                c.last_name as client_last_name,
                u.first_name as agent_first_name,
                u.last_name as agent_last_name,
                car.name as carrier_name,
                (SELECT count(*) FROM carrier_case_requirements req WHERE req.application_id = a.id AND req.status = 'OPEN') as open_requirements_count,
                (
                    SELECT jsonb_build_object(
                        'id', ev.id,
                        'normalized_event_type', ev.normalized_event_type,
                        'normalized_status', ev.normalized_status,
                        'summary', ev.summary,
                        'details', ev.details,
                        'effective_at', ev.effective_at,
                        'applied_state', ev.applied_state,
                        'applied_at', ev.applied_at,
                        'created_at', ev.created_at
                    )
                    FROM carrier_update_events ev
                    WHERE ev.application_id = a.id
                    ${!['ADMIN', 'OPS'].includes(user.role) ? "AND ev.applied_state = 'APPLIED'" : ""}
                    ORDER BY ev.created_at DESC
                    LIMIT 1
                ) as latest_carrier_update
            FROM applications a
            LEFT JOIN clients c ON c.id = a.client_id
            LEFT JOIN users u ON u.id = a.agent_id
            LEFT JOIN carriers car ON car.id = a.carrier_id
            ${whereClause}
            ORDER BY a.updated_at DESC
            LIMIT $${paramIndex++} OFFSET $${paramIndex++}
        `;
        params.push(limit, offset);

        const [countRes, dataRes] = await Promise.all([
            pool.query(countQuery, params.slice(0, paramIndex - 3)),
            pool.query(dataQuery, params)
        ]);

        const total_count = parseInt(countRes.rows[0].total, 10);

        return {
            cases: dataRes.rows,
            total_count,
            has_more: offset + dataRes.rows.length < total_count
        };
    }

    public static async getCaseDetailForUser(user: any, applicationId: string) {
        const rbacCondition = this.getRbacCondition(user);

        const { rows: cases } = await pool.query(`
            SELECT 
                a.id, 
                a.status, 
                a.carrier_status_normalized,
                a.needs_agent_action,
                a.needs_ops_action,
                a.created_at,
                a.updated_at,
                a.product_type,
                a.annual_premium,
                a.payment_timing,
                c.id as client_id,
                c.first_name as client_first_name,
                c.last_name as client_last_name,
                u.id as agent_id,
                u.first_name as agent_first_name,
                u.last_name as agent_last_name,
                car.name as carrier_name
            FROM applications a
            LEFT JOIN clients c ON c.id = a.client_id
            LEFT JOIN users u ON u.id = a.agent_id
            LEFT JOIN carriers car ON car.id = a.carrier_id
            WHERE a.id = $1 AND ${rbacCondition}
        `, [applicationId]);

        if (cases.length === 0) return null;

        const caseData = cases[0];

        const isOps = ['ADMIN', 'OPS'].includes(user.role);
        
        const { rows: updates } = await pool.query(`
            SELECT id, normalized_event_type, normalized_status, summary, details, effective_at, applied_state, applied_at, created_at
            FROM carrier_update_events 
            WHERE application_id = $1 ${!isOps ? "AND applied_state = 'APPLIED'" : ""}
            ORDER BY created_at DESC
        `, [applicationId]);

        const { rows: requirements } = await pool.query(`
            SELECT * FROM carrier_case_requirements 
            WHERE application_id = $1
            ORDER BY created_at DESC
        `, [applicationId]);

        return {
            ...caseData,
            carrier_updates: updates,
            requirements: requirements
        };
    }

    public static async getCaseSummaryMetricsForUser(user: any) {
        const rbacCondition = this.getRbacCondition(user);

        const { rows } = await pool.query(`
            SELECT 
                COUNT(*) as total_active,
                COUNT(*) FILTER (WHERE a.needs_agent_action = true) as needs_agent_action,
                COUNT(*) FILTER (WHERE a.needs_ops_action = true) as needs_ops_action,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized = 'ISSUED') as awaiting_placement,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized = 'PLACED') as placed,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized IN ('SUBMITTED', 'IN_UNDERWRITING', 'PENDING_REQUIREMENT')) as awaiting_underwriting,
                COUNT(*) FILTER (WHERE (SELECT count(*) FROM carrier_case_requirements req WHERE req.application_id = a.id AND req.status = 'OPEN') > 0) as open_requirements,
                COUNT(*) FILTER (WHERE a.last_carrier_update_at >= NOW() - INTERVAL '7 days') as recently_updated,
                COUNT(*) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '30 days' OR (a.last_carrier_update_at IS NULL AND a.created_at < NOW() - INTERVAL '30 days')) as stale
            FROM applications a
            WHERE ${rbacCondition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN')
        `);

        return rows[0];
    }

    public static async getCaseRequirementsSummary(user: any, applicationId: string) {
        // Enforce RBAC
        const caseDetail = await this.getCaseDetailForUser(user, applicationId);
        if (!caseDetail) return null;

        const { rows } = await pool.query(`
            SELECT * FROM carrier_case_requirements 
            WHERE application_id = $1
            ORDER BY created_at DESC
        `, [applicationId]);
        return rows;
    }

    public static async getLatestAppliedCarrierUpdate(user: any, applicationId: string) {
        // Enforce RBAC
        const caseDetail = await this.getCaseDetailForUser(user, applicationId);
        if (!caseDetail) return null;

        const isOps = ['ADMIN', 'OPS'].includes(user.role);
        const { rows } = await pool.query(`
            SELECT id, normalized_event_type, normalized_status, summary, details, effective_at, applied_state, applied_at, created_at
            FROM carrier_update_events 
            WHERE application_id = $1 ${!isOps ? "AND applied_state = 'APPLIED'" : ""}
            ORDER BY created_at DESC LIMIT 1
        `, [applicationId]);
        return rows[0] || null;
    }

    public static getCaseActionFlags(application: any, openRequirementsCount: number) {
        return {
            needsAgentAction: application.needs_agent_action,
            needsOpsAction: application.needs_ops_action,
            hasOpenRequirements: openRequirementsCount > 0,
            openRequirementsCount
        };
    }

    public static async getCaseTimelinePreview(user: any, applicationId: string) {
        // Enforce RBAC
        const caseDetail = await this.getCaseDetailForUser(user, applicationId);
        if (!caseDetail) return null;

        const isOps = ['ADMIN', 'OPS'].includes(user.role);

        // Simple timeline preview combining tasks, communications, and updates
        const { rows } = await pool.query(`
            SELECT id, 'COMMUNICATION' as timeline_type, created_at, status as state, channel as detail
            FROM communications WHERE linked_entity_id = $1 AND linked_entity_type = 'APPLICATION'
            UNION ALL
            SELECT id, 'TASK', created_at, status as state, title as detail
            FROM tasks WHERE linked_entity_id = $1 AND linked_entity_type = 'APPLICATION'
            UNION ALL
            SELECT id, 'UPDATE', created_at, applied_state as state, summary as detail
            FROM carrier_update_events WHERE application_id = $1 ${!isOps ? "AND applied_state = 'APPLIED'" : ""}
            ORDER BY created_at DESC LIMIT 5
        `, [applicationId]);
        return rows;
    }
}
