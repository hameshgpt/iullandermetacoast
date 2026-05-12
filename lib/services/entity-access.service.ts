import { pool } from '@/lib/db/pool';

export async function verifyEntityAccess(entityType: string, entityId: string, user: any): Promise<boolean> {
    const isAgent = user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS';
    const orgId = user.organization_id;
    
    const isAdmin = user.role === 'ADMIN' || user.role === 'OPS';

    let query = '';
    const params: any[] = [entityId];

    if (!isAdmin) {
        params.push(orgId);
    }

    const orgCheck = isAdmin ? '' : `AND organization_id = $2`;

    switch(entityType.toUpperCase()) {
        case 'APPLICATION':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM applications WHERE id = $1 ${orgCheck} AND agent_id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM applications WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'TASK':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM tasks WHERE id = $1 ${orgCheck} AND (assigned_user_id = $${params.length} OR created_by_user_id = $${params.length})`;
            } else {
                query = `SELECT 1 FROM tasks WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'POLICY_COMMISSION':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM policy_commissions WHERE id = $1 ${orgCheck} AND agent_id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM policy_commissions WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'PRODUCER_STATEMENT':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM producer_statements WHERE id = $1 ${orgCheck} AND agent_id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM producer_statements WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'AGENCY_STATEMENT':
            if (isAgent) return false;
            query = `SELECT 1 FROM agency_statements WHERE id = $1 ${orgCheck}`;
            break;
        case 'LEAD':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM leads WHERE id = $1 ${orgCheck} AND assigned_agent_id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM leads WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'CLIENT':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM clients WHERE id = $1 ${orgCheck} AND assigned_agent_id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM clients WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'POLICY':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM policies WHERE id = $1 ${orgCheck} AND owner_user_id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM policies WHERE id = $1 ${orgCheck}`;
            }
            break;
        case 'ORGANIZATION':
            if (isAgent) return false;
            if (isAdmin) {
                query = `SELECT 1 FROM organizations WHERE id = $1`;
            } else {
                query = `SELECT 1 FROM organizations WHERE id = $1 AND id = $2`;
            }
            break;
        case 'USER':
            if (isAgent) {
                params.push(user.id);
                query = `SELECT 1 FROM users WHERE id = $1 ${orgCheck} AND id = $${params.length}`;
            } else {
                query = `SELECT 1 FROM users WHERE id = $1 ${orgCheck}`;
            }
            break;
        default:
            return false;
    }

    try {
        const { rows } = await pool.query(query, params);
        return rows.length > 0;
    } catch (e) {
        console.error('Entity Access Verification Error:', e);
        return false;
    }
}
