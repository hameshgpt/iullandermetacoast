import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { z } from 'zod';
import crypto from 'crypto';

// ---------------------------------------------------------------------------
// Zod Schema Validation
// ---------------------------------------------------------------------------
const leadSchema = z.object({
    first_name: z.string().trim().min(1, 'First name is required'),
    last_name: z.string().trim().min(1, 'Last name is required'),
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    phone: z.string().transform(v => {
        const noDecimals = v.split('.')[0] || '';
        return noDecimals.replace(/\D/g, '');
    }).superRefine((digits, ctx) => {
        if (digits.length === 10) return;
        if (digits.length === 11 && digits.startsWith('1')) return;
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid 10-digit US phone number' });
    }).transform(digits => {
        if (digits.length === 10) return `+1${digits}`;
        return `+${digits}`;
    }),
    state: z.string().trim().optional().transform(v => v === '' ? undefined : v?.toUpperCase()).refine(v => !v || v.length === 2, { message: 'State must be 2 letters' }),
    primary_interest: z.string().trim().optional(),
    tcpa: z.boolean().refine(v => v === true, { message: 'Consent is required' }),
    // UTMs & Source (Meta default)
    utm_source: z.string().optional(),
    utm_campaign: z.string().optional(),
    utm_content: z.string().optional(),
    utm_term: z.string().optional(),
    fbclid: z.string().optional(),
    source: z.string().optional().default('meta'),
    timestamp: z.string().optional().default(() => new Date().toISOString()),
    appointment_time: z.string().optional().nullable(),
});

// ---------------------------------------------------------------------------
// Route Handler
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
    try {
        const rawBody = await req.json();

        // Anti-bot Honeypot pattern
        // The LeadForm front-end component passes the honeypot field strictly as 'honeypot'.
        // Some legacy generic HTML crawlers may attempt 'website'. Both are trapped.
        if (rawBody.honeypot || rawBody.website) {
            console.warn("[lead] Bot detected by honeypot. Dropping silently.");
            return NextResponse.json({ ok: true, forwarded: false });
        }

        const parsed = leadSchema.safeParse(rawBody);

        if (!parsed.success) {
            return NextResponse.json({
                ok: false,
                error: 'Validation failed',
                details: parsed.error.issues
            }, { status: 400 });
        }

        const lead = parsed.data;

        // Idempotency Hash (24hr dupe check)
        const submissionDay = new Date().toISOString().split('T')[0];
        const hashInput = `${lead.email}|${lead.phone}|${lead.state || 'XX'}|${submissionDay}`;
        const idempotencyKey = crypto.createHash('sha256').update(hashInput).digest('hex');

        let newLead: any = null;
        let isDuplicate = false;

        // Database checks and insert
        try {
            const existing = await pool.query(`
                SELECT id FROM leads WHERE idempotency_key = $1 LIMIT 1
            `, [idempotencyKey]);

            if ((existing.rowCount ?? 0) > 0) {
                isDuplicate = true;
                newLead = existing.rows[0];
            } else {
                const userAgent = req.headers.get('user-agent') || null;
                const rawIp = req.headers.get('x-forwarded-for');
                const ip = rawIp ? rawIp.split(',')[0].trim() : null;

                const insertResult = await pool.query(`
                    INSERT INTO leads (
                        first_name, last_name, email, phone, state, savings_range, 
                        appointment_time, source, user_agent, ip, idempotency_key, status
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6,
                        $7, $8, 
                        $9, $10, $11, 'received'
                    )
                    RETURNING id, first_name, last_name, email, phone, state, savings_range, appointment_time, status, attempt_count
                `, [lead.first_name, lead.last_name, lead.email, lead.phone, lead.state || null, lead.primary_interest || null, lead.appointment_time || null, lead.source, userAgent, ip, idempotencyKey]);
                newLead = insertResult.rows[0];
            }
        } catch (dbError: any) {
            console.error("[/api/lead] DB Insert Failure:", dbError.message || dbError);
            // No longer failing open. Return 500 cleanly without leaking raw message to user
            return NextResponse.json({ ok: false, error: 'Internal system error processing submission' }, { status: 500 });
        }

        // Intentionally treat duplicates as success (ok: true) to trigger the frontend
        // "Thank you" step gracefully instead of throwing a scary 409 Conflict,
        // which prevents users who double-click from getting blocked/frustrated.
        if (isDuplicate) {
            return NextResponse.json({ ok: true, leadId: newLead.id, forwarded: false, duplicate: true });
        }

        return NextResponse.json({
            ok: true,
            leadId: newLead?.id,
            forwarded: false,
        });

    } catch (error: any) {
        console.error('[/api/lead] Route Error:', error.message || error);
        return NextResponse.json({ ok: false, error: 'Internal system error' }, { status: 500 });
    }
}
