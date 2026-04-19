import { NextResponse } from 'next/server';
import { createUnifiedDealSchema } from '@/lib/validators/deals';
import { createUnifiedDealService } from '@/lib/services/deals.service';
import { ApiErrorResponse, AppErrorCodes } from '@/lib/validators/shared';

export async function POST(req: Request) {
    try {
        const payload = await req.json();
        const parsed = createUnifiedDealSchema.parse(payload);
        
        // Mock legitimate AppUser
        const mockUser = {
            id: '11111111-1111-1111-1111-111111111111',
            email: 'testagent@meta.com',
            role: 'AGENT',
            first_name: 'Test',
            last_name: 'Agent',
            phone: '555-555-5555'
        };

        const result = await createUnifiedDealService(mockUser as any, parsed);
        return NextResponse.json({ ok: true, data: result }, { status: 200 });
    } catch (e: any) {
         let errorCode = e.code || AppErrorCodes.INTERNAL_ERROR;
         let status = e.status || 500;
         let message = 'Something went wrong while saving the deal. Please try again.';

         if (e.name === 'ZodError') {
             return NextResponse.json({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: e.errors[0].message, details: e.errors } }, { status: 400 });
         }

         if (errorCode === AppErrorCodes.VALIDATION_ERROR) {
             message = e.message;
             status = 400;
         } else if (errorCode === AppErrorCodes.FORBIDDEN) {
             message = e.message;
             status = 403;
         } else if (status === 409) {
             message = e.message;
         }

         return NextResponse.json({ ok: false, error: { code: errorCode, message } }, { status });
    }
}
