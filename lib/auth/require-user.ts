import { AppUser } from '../db/with-db-session';
import { AppErrorCodes, ApiErrorResponse } from '../validators/shared';
import { getSessionCookie } from './session';
import { sql } from '@/lib/db/vercel-mock';

export async function requireUser(): Promise<AppUser> {
    const payload = await getSessionCookie();
    
    if (!payload?.sub) {
        throw new ApiErrorResponse('Unauthorized request - No valid session structure.', AppErrorCodes.UNAUTHORIZED, 401);
    }
    
    // Hydrate live user explicitly enforcing suspensions and session_version parity natively
    const { rows } = await sql`
        SELECT id, role, session_version, status, password_hash, is_active
        FROM users 
        WHERE id = ${payload.sub} 
        LIMIT 1
    `;
    
    const user = rows[0];
    
    if (!user) {
        throw new ApiErrorResponse('Identity not found.', AppErrorCodes.UNAUTHORIZED, 401);
    }
    
    if (user.status !== 'ACTIVE' || user.is_active === false) {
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
