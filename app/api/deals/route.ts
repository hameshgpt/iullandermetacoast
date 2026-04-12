import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { createUnifiedDealSchema } from '@/lib/validators/deals';
import { createUnifiedDealService } from '@/lib/services/deals.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.clients.create);

        const body = await req.json();
        const parseResult = createUnifiedDealSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }
        
        const data = await createUnifiedDealService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });

    } catch (e: any) {
         console.error('API DEALS 500 ERROR:', e);
         let errorCode = e.code || AppErrorCodes.INTERNAL_ERROR;
         let status = e.status || 500;
         let message = 'Something went wrong while saving the deal. Please try again.';

         if (errorCode === AppErrorCodes.VALIDATION_ERROR) {
             message = e.message;
             status = 400;
         } else if (errorCode === AppErrorCodes.FORBIDDEN) {
             message = e.message;
             status = 403;
         } else if (status === 409) {
             message = e.message;
         }

         return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: errorCode, message } 
        }, { status });
    }
}