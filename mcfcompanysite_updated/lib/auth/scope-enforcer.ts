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
    
    if (user.role === 'AGENT') {
        if (targetAgentId !== user.id) {
            throw new ApiErrorResponse('Scope violation: Target belongs to another assigned agent.', AppErrorCodes.FORBIDDEN, 403);
        }
        return;
    }
    
    if (user.role === 'MANAGER') {
        if (targetAgentId === user.id) return; // managers can access their own assignments
        const { rowCount } = await client.query('SELECT 1 FROM users WHERE id=$1 AND manager_id=$2', [targetAgentId, user.id]);
        if (!rowCount) {
            throw new ApiErrorResponse('Scope violation: Target falls geographically outside your organizational hierarchy.', AppErrorCodes.FORBIDDEN, 403);
        }
    }
}
