import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { createApplicationSchema } from '@/lib/validators/applications';
import { createApplicationService } from '@/lib/services/applications.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.applications.create);

        const body = await req.json();
        const parseResult = createApplicationSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        // Implicitly inject the agent matching the authenticated pipeline
        const payload = { ...parseResult.data, agent_id: user.id };
        
        const data = await createApplicationService(user, payload);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message } 
        }, { status: e.status || 500 });
    }
}
// Note: GET handlers mirror Leads completely via standard filtering...
