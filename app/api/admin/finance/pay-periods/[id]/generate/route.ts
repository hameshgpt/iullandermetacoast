import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { generateStatements } from '@/lib/services/financial-close.service';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }
        const result = await generateStatements(params.id, user.id);
        return NextResponse.json({ ok: true, data: result });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
