import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { z } from 'zod';

const applicationSchema = z.object({
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    email: z.string().email('Invalid email address').transform(v => v.trim().toLowerCase()),
    phone: z.string().min(10, 'Phone must be at least 10 chars'),
    npn: z.string().optional(),
    licensed: z.enum(['yes', 'no']),
    experience: z.string().min(1, 'Experience is required'),
});

export async function POST(req: NextRequest) {
    try {
        const rawBody = await req.json();
        
        // Anti-bot Honeypot pattern
        if (rawBody.user_url) {
            console.log("Bot detected by honeypot in Application API. Dropping silently.");
            return NextResponse.json({ ok: true });
        }

        const parsed = applicationSchema.safeParse(rawBody);

        if (!parsed.success) {
            return NextResponse.json({
                ok: false,
                error: 'Validation failed',
                details: parsed.error.issues
            }, { status: 400 });
        }

        const data = parsed.data;

        const insertResult = await sql`
            INSERT INTO agent_applications (
                first_name, last_name, email, phone, npn, licensed, experience
            ) VALUES (
                ${data.first_name}, ${data.last_name}, ${data.email}, ${data.phone}, 
                ${data.npn || null}, ${data.licensed}, ${data.experience}
            )
            RETURNING id
        `;

        return NextResponse.json({
            ok: true,
            applicationId: insertResult.rows[0].id,
        });

    } catch (error) {
        console.error('[/api/applications] Route Error:', error);
        return NextResponse.json({ ok: false, error: 'Internal server error' }, { status: 500 });
    }
}
