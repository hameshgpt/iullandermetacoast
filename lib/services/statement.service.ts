import { pool } from '../db/pool';

export async function getProducerStatements(filters: { orgId?: string, agentId?: string, payPeriodId?: string }) {
    let query = `
        SELECT ps.*, pp.period_start_date, pp.period_end_date, pp.status as period_status,
               u.first_name, u.last_name, o.name as org_name
        FROM producer_statements ps
        JOIN pay_periods pp ON ps.pay_period_id = pp.id
        JOIN users u ON ps.user_id = u.id
        JOIN organizations o ON ps.organization_id = o.id
        WHERE 1=1
    `;
    const params: any[] = [];
    
    if (filters.orgId) {
        params.push(filters.orgId);
        query += ` AND ps.organization_id = $${params.length}`;
    }
    if (filters.agentId) {
        params.push(filters.agentId);
        query += ` AND ps.user_id = $${params.length}`;
    }
    if (filters.payPeriodId) {
        params.push(filters.payPeriodId);
        query += ` AND ps.pay_period_id = $${params.length}`;
    }

    query += ` ORDER BY pp.period_end_date DESC, u.last_name ASC`;
    const { rows } = await pool.query(query, params);
    return rows;
}

export async function getAgencyStatements(filters: { orgId?: string, payPeriodId?: string }) {
    let query = `
        SELECT ast.*, pp.period_start_date, pp.period_end_date, pp.status as period_status,
               o.name as org_name
        FROM agency_statements ast
        JOIN pay_periods pp ON ast.pay_period_id = pp.id
        JOIN organizations o ON ast.organization_id = o.id
        WHERE 1=1
    `;
    const params: any[] = [];
    
    if (filters.orgId) {
        params.push(filters.orgId);
        query += ` AND ast.organization_id = $${params.length}`;
    }
    if (filters.payPeriodId) {
        params.push(filters.payPeriodId);
        query += ` AND ast.pay_period_id = $${params.length}`;
    }

    query += ` ORDER BY pp.period_end_date DESC, o.name ASC`;
    const { rows } = await pool.query(query, params);
    return rows;
}
