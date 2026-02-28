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
        // Email + Phone + State + Age + Submission Day (UTC)
        const submissionDay = new Date().toISOString().split('T')[0];
        const hashInput = `${lead.email}|${lead.phone}|${lead.state}|${lead.age}|${submissionDay}`;
        const idempotencyKey = crypto.createHash('sha256').update(hashInput).digest('hex');

        // Fast-path: check if idempotency key exists
        const existing = await sql`
      SELECT id FROM leads WHERE idempotency_key = ${idempotencyKey} LIMIT 1
    `;

        if ((existing.rowCount ?? 0) > 0) {
            // Avoid duplicate creation. Already processed.
            return NextResponse.json({ ok: true, leadId: existing.rows[0].id, forwarded: false, duplicate: true });
        }

        // Capture Request Metadata
        const userAgent = req.headers.get('user-agent') || null;
        let ip = req.headers.get('x-forwarded-for') || null;
        if (ip && ip.includes(',')) ip = ip.split(',')[0].trim();

        // Insert into 'leads' as 'queued'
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

        const newLead = insertResult.rows[0];

        // Immediate forward attempt to VanillaSoft
        const delivery = await sendToVanillaSoft({
            id: newLead.id,
            first_name: newLead.first_name,
            last_name: newLead.last_name,
            email: newLead.email,
            phone: newLead.phone,
            state: newLead.state,
            age: newLead.age,
            booking_reason: newLead.booking_reason,
            investment_accounts: newLead.investment_accounts || [],
            appointment_time: newLead.appointment_time,
            status: newLead.status,
            attempt_count: newLead.attempt_count
        });

        const newStatus = delivery.success ? 'sent' : 'failed';
        const nextAttemptCount = newLead.attempt_count + 1;

        // Update DB with result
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

        // DO NOT block UX -> return 200 OK regardless of VanillaSoft success
        return NextResponse.json({
            ok: true,
            leadId: newLead.id,
            forwarded: delivery.success,
            warning: delivery.success ? undefined : 'Forwarding failed; queued for retry.'
        });

    } catch (error) {
        console.error('[/api/lead] Route Error:', error);
        // If we fail before DB insert, or DB goes down, bubble 500
        return NextResponse.json({ ok: false, error: 'Internal Server Error' }, { status: 500 });
    }
}
