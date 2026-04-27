import { PoolClient } from 'pg';
import { AppUser } from '../db/with-db-session';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

/**
 * Ensures the target Agent ID falls strictly within the scope of the requesting User.
 * Admins/Ops bypass. Agents must strictly match. Managers must strictly match their team.
 */
export async function enforceAgentOwnershipScope(client: PoolClient, user: AppUser, targetAgentId: string | null): Promise<void> {
    if (user.role === 'ADMIN' || user.role === 'OPS') return;
    
    if (!targetAgentId) {
        throw new ApiErrorResponse('Scope violation: Resource is unassigned and globally protected.', AppErrorCodes.FORBIDDEN, 403);
    }
    
    if (user.role === 'MANAGER' || user.membership_role === 'ORG_MANAGER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_OWNER') {
        if (targetAgentId === user.id) return; // users can access their own assignments
        
        // 1. Primary Source of Truth: Organization Memberships Recursive Tree
        const { rowCount: treeCount } = await client.query(`
            WITH RECURSIVE org_tree AS (
                SELECT user_id
                FROM organization_memberships
                WHERE reports_to_user_id = $1 AND is_active = true

                UNION ALL

                SELECT om.user_id
                FROM organization_memberships om
                INNER JOIN org_tree ot ON om.reports_to_user_id = ot.user_id
                WHERE om.is_active = true
            )
            SELECT 1 FROM org_tree WHERE user_id = $2 LIMIT 1
        `, [user.id, targetAgentId]);

        if (treeCount) return;

        // ORG_ADMIN and ORG_OWNER can also see anyone in their primary organization
        if (user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_OWNER') {
             const { rowCount: orgCount } = await client.query(`
                 SELECT 1 FROM organization_memberships 
                 WHERE user_id = $1 AND organization_id = $2 AND is_primary = true AND is_active = true
             `, [targetAgentId, user.organization_id]);
             if (orgCount) return;
        }

        // 2. Legacy Fallback: manager_id check
        const { rowCount: legacyCount } = await client.query('SELECT 1 FROM users WHERE id=$1 AND manager_id=$2', [targetAgentId, user.id]);
        if (!legacyCount) {
            throw new ApiErrorResponse('Scope violation: Target falls geographically outside your organizational hierarchy.', AppErrorCodes.FORBIDDEN, 403);
        }
    } else if (user.role === 'AGENT') {
        if (targetAgentId !== user.id) {
            throw new ApiErrorResponse('Scope violation: Target belongs to another assigned agent.', AppErrorCodes.FORBIDDEN, 403);
        }
    }
}
