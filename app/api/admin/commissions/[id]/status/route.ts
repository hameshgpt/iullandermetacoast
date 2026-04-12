import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { adminPayoutTransitSchema, adminUpdatePayoutStatus } from '@/lib/services/payout_control.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user || !['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ error: 'Admin or Ops override required' }, { status: 403 });
        }

        const body = await req.json();
        const parsed = adminPayoutTransitSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', details: parsed.error.issues }, { status: 400 });
        }

        const result = await adminUpdatePayoutStatus(user, params.id, parsed.data);
        return NextResponse.json(result);
    } catch (err: any) {
        if (err instanceof ApiErrorResponse) {
            return NextResponse.json({ error: err.message }, { status: err.httpStatus });
        }
        console.error('Manual Payout Override Exception:', err);
        return NextResponse.json({ error: 'Internal Server Error', stack: err.stack, message: err.message }, { status: 500 });
    }
}
