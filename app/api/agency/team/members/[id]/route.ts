import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        if (!user.organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'User has no primary organization', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient organization permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Verify member belongs to this org
            const { rowCount } = await client.query(
                'SELECT 1 FROM organization_memberships WHERE user_id = $1 AND organization_id = $2 FOR UPDATE', 
                [params.id, user.organization_id]
            );
            if (!rowCount) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'Member not found in this organization', code: 'NOT_FOUND' } }, { status: 404 });
            }

            if (body.action === 'DISABLE' || body.action === 'REACTIVATE') {
                const isActive = body.action === 'REACTIVATE';
                await client.query('UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2', [isActive, params.id]);
                await client.query('UPDATE organization_memberships SET is_active = $1 WHERE user_id = $2 AND organization_id = $3', [isActive, params.id, user.organization_id]);
                await client.query('COMMIT');
                return NextResponse.json({ ok: true });
            } 
            else if (body.action === 'RESET_PASSWORD' && body.new_password) {
                // To keep this pure for this exercise, we aren't pulling in bcrypt inside API routes if they aren't fully configured
                // Wait, bcrypt is already imported in accept/route.ts, let's use it
                const bcrypt = require('bcrypt');
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(body.new_password, salt);

                await client.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hashedPassword, params.id]);
                await client.query('COMMIT');
                return NextResponse.json({ ok: true });
            }
            else {
                throw new Error('Invalid action');
            }

        } catch (e: any) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Agency member PATCH error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
