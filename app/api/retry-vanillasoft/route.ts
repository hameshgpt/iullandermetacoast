import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { sendToVanillaSoft, LeadRecord } from '@/lib/vanillasoft';

// Required by Vercel for Cron jobs
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  // Security verification - ensure requests only come from Vercel Cron
  // NOTE: You must set CRON_SECRET in Vercel settings and add it to `vercel.json`
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse('Unauthorized', { status: 401 });
    }
  }

  try {
    // Atomic Claim: Retrieve and lock up to 20 leads while instantly shifting their status to 'processing'
    // This entirely negates Vercel Cron overlap race conditions.
    const claimedLeads = await sql`
      WITH claimed AS (
        SELECT id
        FROM leads
        WHERE status IN ('queued', 'failed')
          AND attempt_count < 10
          AND (
            last_attempt_at IS NULL 
            OR last_attempt_at < NOW() - (power(2, attempt_count) * interval '1 minute')
          )
        ORDER BY created_at ASC
        LIMIT 20
        FOR UPDATE SKIP LOCKED
      )
      UPDATE leads
      SET 
        status = 'processing',
        last_attempt_at = now()
      WHERE id IN (SELECT id FROM claimed)
      RETURNING id, first_name, last_name, email, phone, state, age, booking_reason, investment_accounts, appointment_time, status, attempt_count;
    `;

    if ((claimedLeads.rowCount ?? 0) === 0) {
      return NextResponse.json({ ok: true, message: 'No leads to retry', processed: 0 });
    }

    const results = [];

    for (const lead of claimedLeads.rows) {
      const record: LeadRecord = {
        id: lead.id,
        first_name: lead.first_name,
        last_name: lead.last_name,
        email: lead.email,
        phone: lead.phone,
        state: lead.state,
        age: lead.age,
        booking_reason: lead.booking_reason,
        investment_accounts: Array.isArray(lead.investment_accounts) ? lead.investment_accounts : [],
        appointment_time: lead.appointment_time,
        status: lead.status,
        attempt_count: lead.attempt_count
      };

      const delivery = await sendToVanillaSoft(record);

      const newStatus = delivery.success ? 'sent' : 'failed';
      // attempt_count was ALREADY incremented conceptually, we just apply the physical bounds now.
      const newAttemptCount = lead.attempt_count + 1;

      await sql`
        UPDATE leads
        SET 
          status = ${newStatus},
          attempt_count = ${newAttemptCount},
          last_attempt_at = now(),
          last_error = ${delivery.error || null},
          updated_at = now()
        WHERE id = ${lead.id}
      `;

      results.push({
        id: lead.id,
        success: delivery.success,
        error: delivery.error
      });
    }

    return NextResponse.json({
      ok: true,
      processed: results.length,
      details: results
    });
  } catch (err) {
    console.error('[/api/retry-vanillasoft] Cron execution failed', err);
    return NextResponse.json({ ok: false, error: 'Cron execution failed' }, { status: 500 });
  }
}
