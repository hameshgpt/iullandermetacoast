import { NextRequest, NextResponse } from 'next/server';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface LeadPayload {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    state: string;
    employment_status: string;
    income_range: string;
    goal: string;
    time_horizon: string;
    tcpa: boolean;
    // UTMs
    utm_source?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
    fbclid?: string;
    // Meta
    timestamp?: string;
}

const REQUIRED_FIELDS: (keyof LeadPayload)[] = [
    'first_name',
    'last_name',
    'email',
    'phone',
    'state',
    'employment_status',
    'income_range',
    'goal',
    'time_horizon',
];

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
    let body: Partial<LeadPayload>;

    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
    }

    // Validate required fields
    const missing = REQUIRED_FIELDS.filter((f) => !body[f]);
    if (missing.length > 0) {
        return NextResponse.json(
            { ok: false, error: `Missing required fields: ${missing.join(', ')}` },
            { status: 422 }
        );
    }

    // Validate email format
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(body.email || '')) {
        return NextResponse.json({ ok: false, error: 'Invalid email format.' }, { status: 422 });
    }

    const payload: LeadPayload = {
        first_name: body.first_name!,
        last_name: body.last_name!,
        email: body.email!,
        phone: body.phone!,
        state: body.state!,
        employment_status: body.employment_status!,
        income_range: body.income_range!,
        goal: body.goal!,
        time_horizon: body.time_horizon!,
        tcpa: !!body.tcpa,
        utm_source: body.utm_source,
        utm_campaign: body.utm_campaign,
        utm_content: body.utm_content,
        utm_term: body.utm_term,
        fbclid: body.fbclid,
        timestamp: body.timestamp || new Date().toISOString(),
    };

    const webhookUrl = process.env.VANILLASOFT_WEBHOOK_URL;

    if (!webhookUrl) {
        // Dev/test fallback — log and return success
        console.log('[/api/lead] VANILLASOFT_WEBHOOK_URL not set — logging payload:', JSON.stringify(payload, null, 2));
        return NextResponse.json({ ok: true });
    }

    try {
        const forward = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!forward.ok) {
            const text = await forward.text().catch(() => '');
            console.error('[/api/lead] Webhook returned non-OK status:', forward.status, text);
            // Return success to client even if webhook fails — don't block the user
            return NextResponse.json({ ok: true });
        }
    } catch (err) {
        console.error('[/api/lead] Webhook fetch error:', err);
        // Same: don't block the user
        return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
}
