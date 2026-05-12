import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommunicationService } from '@/lib/services/communication.service';
import { pool } from '@/lib/db/pool';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(req.url);
        
        let orgId: string | null = user.organization_id!;
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            orgId = searchParams.get('organization_id') || null;
        }

        const templates = await CommunicationService.getTemplates(orgId);

        return NextResponse.json({ ok: true, data: templates });
    } catch (error: any) {
        console.error('List Templates Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        
        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to create templates' } }, { status: 403 });
        }

        const body = await req.json();

        let orgId: string | null = user.organization_id!;
        let isGlobal = false;

        if (user.role === 'ADMIN' || user.role === 'OPS') {
            isGlobal = body.is_global === true;
            if (isGlobal) {
                orgId = null;
            }
        }

        const { rows } = await pool.query(`
            INSERT INTO communication_templates (
                organization_id, created_by_user_id, template_type, name, subject_template, body_template, is_active, is_global
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `, [
            orgId, user.id, body.template_type, body.name, body.subject_template || null, body.body_template, true, isGlobal
        ]);

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'COMMUNICATION_TEMPLATE_CREATED', 'TEMPLATE', $2, $3)
        `, [user.id, rows[0].id, JSON.stringify({ name: rows[0].name })]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        console.error('Create Template Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}
