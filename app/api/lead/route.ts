import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { z } from 'zod';
import { sendToVanillaSoft } from '@/lib/vanillasoft';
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
    age: z.coerce.number().int().min(18, 'Age must be at least 18'),
    main_reason: z.string().min(1, 'Reason required'),
    retirement_accounts: z.union([z.string(), z.array(z.string())]).transform(v =>
        Array.isArray(v) ? v.filter(Boolean) : v ? [v] : []
    ),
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
        const hashInput = `${lead.email}|${lead.phone}|${lead.state}|${lead.age}|${submissionDay}`;
        const idempotencyKey = crypto.createHash('sha256').update(hashInput).digest('hex');

        let newLead: any = null;
        let isDuplicate = false;

        // Database checks and insert
        try {
            const existing = await sql`
                SELECT id FROM leads WHERE idempotency_key = ${idempotencyKey} LIMIT 1
            `;

            if ((existing.rowCount ?? 0) > 0) {
                isDuplicate = true;
                newLead = existing.rows[0];
            } else {
                const userAgent = req.headers.get('user-agent') || null;
                let ip = req.headers.get('x-forwarded-for') || null;
                if (ip && ip.includes(',')) ip = ip.split(',')[0].trim();

                const insertResult = await sql`
                    INSERT INTO leads (
                        first_name, last_name, email, phone, state, age, booking_reason, 
                        investment_accounts, appointment_time, source, user_agent, ip, idempotency_key, status
                    ) VALUES (
                        ${lead.first_name}, ${lead.last_name}, ${lead.email}, ${lead.phone}, ${lead.state}, ${lead.age},
                        ${lead.main_reason}, ${`{${lead.retirement_accounts.map(a => `"${a}"`).join(',')}}`}, ${lead.appointment_time || null}, ${lead.source}, 
                        ${userAgent}, ${ip}, ${idempotencyKey}, 'queued'
                    )
                    RETURNING id, first_name, last_name, email, phone, state, age, booking_reason, investment_accounts, appointment_time, status, attempt_count
                `;
                newLead = insertResult.rows[0];
                console.log("Lead stored successfully in pending/queued state");
            }
        } catch (dbError) {
            console.error("Database insert failed:", dbError);
            // We fail open. The db insert failed, but we still try to send to CRM.
        }

        if (isDuplicate) {
            return NextResponse.json({ ok: true, leadId: newLead.id, forwarded: false, duplicate: true });
        }

        console.log("CRM delivery attempt");
        let delivery: { success: boolean; error?: string } = { success: false, error: 'Not attempted' };

        try {
            delivery = await sendToVanillaSoft({
                id: newLead?.id || crypto.randomUUID(),
                first_name: lead.first_name,
                last_name: lead.last_name,
                email: lead.email,
                phone: lead.phone,
                state: lead.state,
                age: lead.age,
                booking_reason: lead.main_reason,
                investment_accounts: Array.isArray(lead.retirement_accounts) ? lead.retirement_accounts : [lead.retirement_accounts],
                appointment_time: lead.appointment_time || null,
                status: 'queued',
                attempt_count: 0
            });
        } catch (error) {
            console.error("VanillaSoft delivery failed:", error);

            // The prompt requests inserting into the DB if VanillaSoft fails
            // If the DB is working and newLead exists, we just update it.
            // If it doesn't exist, we fallback insert it here.
            if (!newLead) {
                try {
                    await sql`
                        INSERT INTO leads (
                            first_name, last_name, email, phone, state, age, booking_reason, 
                            investment_accounts, status, idempotency_key
                        ) VALUES (
                            ${lead.first_name}, ${lead.last_name}, ${lead.email}, ${lead.phone}, ${lead.state}, ${lead.age},
                            ${lead.main_reason}, ${`{${lead.retirement_accounts.map(a => `"${a}"`).join(',')}}`}, 'pending', ${idempotencyKey}
                        )
                    `;
                    console.log("Lead stored successfully after CRM fail");
                } catch (fallbackDbError) {
                    console.error("Fallback DB insert also failed:", fallbackDbError);
                }
            }
        }

        if (newLead) {
            try {
                const newStatus = delivery.success ? 'sent' : 'failed';
                const nextAttemptCount = (newLead.attempt_count || 0) + 1;
                await sql`
                    UPDATE leads
                    SET 
                        status = ${newStatus},
                        attempt_count = ${nextAttemptCount},
                        last_attempt_at = now(),
                        last_error = ${delivery.error || null},
                        updated_at = now()
                    WHERE id = ${newLead.id}
                `;
            } catch (dbUpdateError) {
                console.error("Database update failed:", dbUpdateError);
            }
        }

        // DO NOT block UX -> return 200 OK regardless of backend success
        return NextResponse.json({
            ok: true,
            leadId: newLead?.id,
            forwarded: delivery.success,
        });

    } catch (error) {
        console.error('[/api/lead] Route Error:', error);
        // Step 4: Add safe response handling - avoid unhandled rejections, always return ok
        return NextResponse.json({ ok: true });
    }
}
