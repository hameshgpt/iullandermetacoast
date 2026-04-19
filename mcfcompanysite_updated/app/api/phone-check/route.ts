import { NextRequest, NextResponse } from 'next/server';

// ---------------------------------------------------------------------------
// Types — Abstract Phone Intelligence API v1 response shape
// ---------------------------------------------------------------------------
interface AbstractPhoneResponse {
    phone: string;
    valid: boolean;
    format?: {
        e164?: string;
        international?: string;
        national?: string;
    };
    country?: {
        code?: string;
        name?: string;
        prefix?: string;
    };
    location?: string;
    type?: string; // "mobile", "landline", "voip", "toll_free", etc.
    carrier?: string;
}

interface PhoneCheckSignals {
    carrier: string | null;
    line_type: string | null;
    is_valid: boolean;
    is_voip: boolean;
    risk_level: string | null;
}

interface PhoneCheckResponse {
    ok: boolean;
    blocked: boolean;
    decision: 'allow' | 'reject';
    signals: PhoneCheckSignals;
    message?: string;
}

// Line types we always block — regardless of other signals
const BLOCKED_LINE_TYPES = new Set(['voip', 'toll_free', 'pager']);

/**
 * Normalize a US phone number to E.164 format (+1XXXXXXXXXX).
 * Returns null if the number cannot be normalized.
 */
function normalizePhone(raw: string): string | null {
    const digits = raw.replace(/\D/g, '');

    if (digits.length === 10) {
        return `+1${digits}`;
    }

    if (digits.length === 11 && digits.startsWith('1')) {
        return `+${digits}`;
    }

    return null; // invalid length
}

// ---------------------------------------------------------------------------
// POST /api/phone-check
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest): Promise<NextResponse<PhoneCheckResponse | { ok: false; error: string }>> {
    console.log("Phone validation start");
    // Parse body
    let body: { phone?: string; country?: string };
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
    }

    if (!body.phone || typeof body.phone !== 'string') {
        return NextResponse.json({ ok: false, error: 'phone is required.' }, { status: 400 });
    }

    // Normalize to E.164
    const e164 = normalizePhone(body.phone);
    if (!e164) {
        return NextResponse.json({ ok: false, error: 'Invalid phone format. Must be a 10- or 11-digit US number.' }, { status: 400 });
    }

    const apiKey = process.env.ABSTRACT_PHONE_API_KEY;

    // ---------------------------------------------------------------------------
    // If no API key configured → fail open (allow) so dev/test works
    // Note: This route is ADVISORY. It fails open to prevent blocking real users on API outages.
    // ---------------------------------------------------------------------------
    if (!apiKey) {
        console.warn('[telemetry][phone-check] fail_open_event_fired (missing_key)');
        return NextResponse.json({
            ok: true,
            blocked: false,
            decision: 'allow',
            signals: {
                carrier: null,
                line_type: null,
                is_valid: true,
                is_voip: false,
                risk_level: null,
            },
        });
    }

    // ---------------------------------------------------------------------------
    // Call Abstract Phone Intelligence API
    // ---------------------------------------------------------------------------
    const url = new URL('https://phonevalidation.abstractapi.com/v1/');
    url.searchParams.set('api_key', apiKey); // key never exposed to frontend
    url.searchParams.set('phone', e164.replace('+', '')); // Abstract expects digits only

    let abstract: AbstractPhoneResponse;

    try {
        const res = await fetch(url.toString(), { cache: 'no-store' });

        // Quota / rate-limit → fail open so legitimate users aren't blocked
        if (res.status === 429 || res.status === 402) {
            console.warn(`[telemetry][phone-check] fail_open_event_fired (quota_exceeded)`);
            return NextResponse.json({
                ok: true,
                blocked: false,
                decision: 'allow',
                signals: {
                    carrier: null,
                    line_type: null,
                    is_valid: true,
                    is_voip: false,
                    risk_level: null,
                },
            });
        }

        if (!res.ok) {
            console.warn(`[telemetry][phone-check] fail_open_event_fired (http_${res.status})`);
            // Fail open on unexpected upstream errors
            return NextResponse.json({
                ok: true,
                blocked: false,
                decision: 'allow',
                signals: {
                    carrier: null,
                    line_type: null,
                    is_valid: true,
                    is_voip: false,
                    risk_level: null,
                },
            });
        }

        abstract = (await res.json()) as AbstractPhoneResponse;
    } catch (err) {
        console.warn('[telemetry][phone-check] fail_open_event_fired (network_error)');
        // Network error → fail open
        return NextResponse.json({
            ok: true,
            blocked: false,
            decision: 'allow',
            signals: {
                carrier: null,
                line_type: null,
                is_valid: true,
                is_voip: false,
                risk_level: null,
            },
        });
    }

    // ---------------------------------------------------------------------------
    // Evaluate signals
    // ---------------------------------------------------------------------------
    const lineType = abstract.type?.toLowerCase() ?? null;
    const carrier = abstract.carrier ?? null;
    const isValid = abstract.valid === true;
    const isVoip = lineType === 'voip';

    // Block conditions — any single true → rejected
    const blocked =
        !isValid ||
        isVoip ||
        BLOCKED_LINE_TYPES.has(lineType ?? '');

    const signals: PhoneCheckSignals = {
        carrier,
        line_type: lineType,
        is_valid: isValid,
        is_voip: isVoip,
        risk_level: null, // Abstract Phone Validation v1 doesn't expose risk_level; extend if using a higher-tier plan
    };

    // Log only non-sensitive metadata (never the API key)
    if (blocked) {
        console.log(`[phone-check] BLOCKED: line_type=${lineType} is_valid=${isValid} is_voip=${isVoip}`);
    }

    return NextResponse.json({
        ok: true,
        blocked,
        decision: blocked ? 'reject' : 'allow',
        signals,
    });
}
