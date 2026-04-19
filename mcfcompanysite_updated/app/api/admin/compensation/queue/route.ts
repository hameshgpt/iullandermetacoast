import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { decryptString } from '@/lib/security/crypto';
import { calculateAgeFromDob } from '@/lib/services/compensation.engine';
import { evaluateCompensationAutomations } from '@/lib/services/automation.service';

export const dynamic = 'force-dynamic';


export async function GET(req: Request) {
    let user;
    try { user = await requireUser(); } catch(e) { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    const client = await pool.connect();
    try {
        const { rows } = await client.query(`
            SELECT 
                c.id as commission_id, 
                c.policy_id, 
                c.review_reason,
                c.comp_status,
                c.created_at,
                c.updated_at as calculated_at,
                a.id as application_id,
                a.product_type as crm_product_type,
                a.annual_premium as mapped_premium,
                a.term_years,
                a.product_variant,
                u.first_name,
                u.last_name,
                cr.id as carrier_id,
                cr.name as carrier_name,
                c.matched_schedule_id,
                cpm.id as carrier_product_mapping_id,
                cpm.schedule_product_code,
                cl.date_of_birth,
                cl.encrypted_dob
            FROM policy_commissions c
            JOIN policies p ON c.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            JOIN users u ON a.agent_id = u.id
            JOIN carriers cr ON a.carrier_id = cr.id
            JOIN clients cl ON a.client_id = cl.id
            LEFT JOIN carrier_product_mappings cpm ON (cpm.carrier_id = a.carrier_id AND cpm.crm_product_type = a.product_type)
            WHERE c.comp_status = 'NEEDS_REVIEW'
            ORDER BY c.created_at DESC
            LIMIT $1 OFFSET $2;
        `, [limit, offset]);

        const hydratedRows = rows.map(r => {
            let clientAge: number | null = null;
            if (r.encrypted_dob) {
                try {
                    const decryptedDob = decryptString(r.encrypted_dob);
                    clientAge = calculateAgeFromDob(decryptedDob);
                } catch { /* fallback */ }
            } else if (r.date_of_birth) {
                clientAge = calculateAgeFromDob(r.date_of_birth);
            }

            return {
                commission_id: r.commission_id,
                policy_id: r.policy_id,
                application_id: r.application_id,
                agent_name: `${r.first_name} ${r.last_name}`,
                carrier_id: r.carrier_id,
                carrier_name: r.carrier_name,
                crm_product_type: r.crm_product_type,
                mapped_premium: parseFloat(r.mapped_premium),
                term_years: r.term_years,
                product_variant: r.product_variant,
                client_age: clientAge,
                review_reason: r.review_reason,
                comp_status: r.comp_status,
                created_at: r.created_at,
                calculated_at: r.calculated_at,
                carrier_product_mapping_id: r.carrier_product_mapping_id,
                matched_schedule_id: r.matched_schedule_id,
                schedule_product_code: r.schedule_product_code
            };
        });

        // ═══════════════════════════════════════════════════════
        // PHASE 4 STEP 7: JIT AUTOMATION TRIGGER
        // Passive hook triggering Workflow Engine correctly safely
        // ═══════════════════════════════════════════════════════
        await evaluateCompensationAutomations(client, user as any).catch(err => {
            console.error('[Automation Fault]', err);
        });

        return NextResponse.json({ ok: true, data: hydratedRows });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}