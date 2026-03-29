import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { z } from 'zod';
import crypto from 'crypto';

// ---------------------------------------------------------------------------
// Zod Schema Validation
// ---------------------------------------------------------------------------
const leadSchema = z.object({
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    email: z.string().email('Invalid email address').transform(v => v.trim().toLowerCase()),
    phone: z.string().min(10, 'Phone must be at least 10 chars').transform(v => {
        // Normalize to E.164-ish (digits only) mapping standard +1
        // Drop decimals if they copy-pasted a weird float
        const noDecimals = v.split('.')[0];
        const digits = noDecimals.replace(/\D/g, '');
        if (digits.length === 10) return `+1${digits}`;
        if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
        return v; // fallback
    }),
    state: z.string().length(2, 'State must be 2 letters').transform(v => v.toUpperCase()),
    primary_interest: z.string().optional(),
    tcpa: z.boolean().optional().default(true),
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
    console.log("Lead submission received");
    try {
        const rawBody = await req.json();
        
        // Anti-bot Honeypot pattern
        if (rawBody.website) {
            console.log("Bot detected by honeypot in Lead API. Dropping silently.");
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
        const hashInput = `${lead.email}|${lead.phone}|${lead.state}|${submissionDay}`;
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
                let ip = req.headers.get('x-forwarded-for') || null;
                if (ip && ip.includes(',')) ip = ip.split(',')[0].trim();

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
                `, [lead.first_name, lead.last_name, lead.email, lead.phone, lead.state, lead.primary_interest || null, lead.appointment_time || null, lead.source, userAgent, ip, idempotencyKey]);
                newLead = insertResult.rows[0];
                console.log("Lead stored successfully in database");
            }
        } catch (dbError) {
            console.error("Database insert failed:", dbError);
            // We fail open so the user UX isn't blocked on DB failure.
        }

        if (isDuplicate) {
            return NextResponse.json({ ok: true, leadId: newLead.id, forwarded: false, duplicate: true });
        }

        // ---------------------------------------------------------------------------
        // DO NOT block UX -> return 200 OK
        // ---------------------------------------------------------------------------
        return NextResponse.json({
            ok: true,
            leadId: newLead?.id,
            forwarded: false,
        });

    } catch (error) {
        console.error('[/api/lead] Route Error:', error);
        // Step 4: Add safe response handling - avoid unhandled rejections, always return ok
        return NextResponse.json({ ok: true });
    }
}
