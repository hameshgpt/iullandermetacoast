import { NextResponse } from 'next/server';
import bcryptjs from 'bcryptjs';

export async function GET() {
    try {
        const hash = await bcryptjs.hash('TestPass2026!', 10);
        const match = await bcryptjs.compare('TestPass2026!', hash);
        return NextResponse.json({ ok: true, hash, match });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message, stack: e.stack }, { status: 500 });
    }
}
