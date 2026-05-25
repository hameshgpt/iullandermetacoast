import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import bcrypt from 'bcryptjs';
import { emitSystemEvent } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'MANAGER' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const { rows } = await pool.query(`
            SELECT 
                u.id, u.first_name, u.last_name, u.email, u.role, 
                (u.status = 'ACTIVE') as is_active, u.created_at, u.last_login_at,
                u.login_status, u.invited_at,
                m.membership_role, o.org_type, o.name as org_name
            FROM users u
            LEFT JOIN organization_memberships m ON m.user_id = u.id AND m.is_primary = true AND m.is_active = true
            LEFT JOIN organizations o ON o.id = m.organization_id
            ORDER BY u.created_at DESC
        `);
        return NextResponse.json({ users: rows });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}

export async function POST(req: Request) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Only Admins can create users manually' }, { status: 403 });
        }

        const body = await req.json();
        const { first_name, last_name, email, role, password } = body;

        if (!first_name || !last_name || !email || !role || !password) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Enforce valid roles natively firmly
        const validRoles = ['OPS', 'ADMIN'];
        if (!validRoles.includes(role)) {
            return NextResponse.json({ error: 'Only ADMIN and OPS platform roles can be created here' }, { status: 400 });
        }

        const defaultHash = await bcrypt.hash(password, 10);

        const { rows } = await pool.query(`
            INSERT INTO users (first_name, last_name, email, role, password_hash, status)
            VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
            RETURNING id, first_name, last_name, email, role, (status = 'ACTIVE') as is_active
        `, [first_name, last_name, email.toLowerCase(), role, defaultHash]);

        const newUser = rows[0];

        await emitSystemEvent({
            event_type: 'USER_CREATED',
            entity_type: 'USER',
            entity_id: newUser.id,
            user_id: admin.id,
            payload: { role: newUser.role }
        });

        return NextResponse.json({ user: newUser });
    } catch (e: any) {
        if (e.message.includes('duplicate key')) {
            return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
        }
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
