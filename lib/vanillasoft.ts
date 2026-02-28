import { sql } from '@vercel/postgres';

export interface LeadRecord {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    state: string;
    age: number;
    booking_reason: string;
    investment_accounts: string[];
    appointment_time?: string | null;
    status: string;
    attempt_count: number;
}

const REASON_MAP: Record<string, string> = {
    'protect': 'Protect what I’ve built',
    'reduce_taxes': 'Reduce long-term taxes',
    'safer_growth': 'Structure safer growth',
    'plan_income': 'Plan future income'
};

const ACCOUNT_MAP: Record<string, string> = {
    '401k': '401(k)',
    'ira': 'IRA',
    'brokerage': 'Brokerage account',
    'real_estate': 'Real estate',
    'none': 'None currently'
};

export async function sendToVanillaSoft(lead: LeadRecord): Promise<{ success: boolean; error?: string }> {
    const webhookUrl = process.env.VANILLASOFT_WEBHOOK_URL;

    if (!webhookUrl) {
        return { success: false, error: 'VANILLASOFT_WEBHOOK_URL is not configured.' };
    }

    // Exact VanillaSoft field names mapped
    const payload = {
        first_name: lead.first_name,
        last_name: lead.last_name,
        email: lead.email,
        phone_number: lead.phone,
        state: lead.state,
        age: lead.age,
        booking_reason: REASON_MAP[lead.booking_reason] || lead.booking_reason,
        investment_accounts: lead.investment_accounts.map(a => ACCOUNT_MAP[a] || a).join(', '),
        appointment_time: lead.appointment_time || undefined,
        external_id: lead.id, // For VanillaSoft handling if they support it
    };

    let responseStatus = null;
    let responseBody = null;
    let success = false;
    let errorMsg = undefined;

    try {
        const formParams = new URLSearchParams();
        Object.entries(payload).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                formParams.append(key, String(value));
            }
        });

        const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                ...(process.env.VANILLASOFT_API_KEY && { 'Authorization': `Bearer ${process.env.VANILLASOFT_API_KEY}` })
            },
            body: formParams.toString(),
        });

        responseStatus = res.status;
        responseBody = await res.text().catch(() => '');
        success = res.ok;

        if (!success) {
            errorMsg = `VanillaSoft responded with ${res.status}: ${responseBody.substring(0, 200)}`;
        }
    } catch (error) {
        responseBody = error instanceof Error ? error.message : String(error);
        errorMsg = `Fetch error: ${responseBody}`;
    }

    // Log delivery attempt
    try {
        await sql`
      INSERT INTO lead_deliveries (
        lead_id, request_payload, response_status, response_body, success
      ) VALUES (
        ${lead.id}, ${JSON.stringify(payload)}, ${responseStatus}, ${responseBody}, ${success}
      )
    `;
    } catch (dbError) {
        console.error('Failed to log delivery attempt', dbError);
    }

    return { success, error: errorMsg };
}
