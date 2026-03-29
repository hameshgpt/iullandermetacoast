import { AppUser } from '../db/with-db-session';
import { AppErrorCodes, ApiErrorResponse } from '../validators/shared';
import { getSessionCookie } from './session';
import { pool } from '@/lib/db/pool';

export async function requireUser(): Promise<AppUser> {
    const payload = await getSessionCookie();
    
    if (!payload?.sub) {
        throw new ApiErrorResponse('Unauthorized request - No valid session structure.', AppErrorCodes.UNAUTHORIZED, 401);
    }
    
    // Hydrate live user explicitly enforcing suspensions and session_version parity natively
    const { rows } = await pool.query(`SELECT id, role, session_version, status, password_hash FROM users WHERE id = $1 LIMIT 1`, [payload.sub]);
    
    const user = rows[0];
    
    if (!user) {
        throw new ApiErrorResponse('Identity not found.', AppErrorCodes.UNAUTHORIZED, 401);
    }
    
    if (user.status !== 'ACTIVE') {
        throw new ApiErrorResponse('Account has been suspended or disabled.', AppErrorCodes.UNAUTHORIZED, 403);
    }
    
    if (user.password_hash === null) {
        throw new ApiErrorResponse('Identity requires a valid credential binding natively.', AppErrorCodes.UNAUTHORIZED, 401);
    }
    
    // Session Invalidation check (global logout if db session_version shifted)
    if (user.session_version !== payload.session_version) {
        throw new ApiErrorResponse('Session invalidated entirely locally. Re-authenticate natively.', AppErrorCodes.UNAUTHORIZED, 401);
    }
    
    return {
        id: user.id,
        role: user.role
    };
}
