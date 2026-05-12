import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getOrganizationContractsService, createOrganizationContractService, updateOrganizationContractService } from '@/lib/services/contracts.service';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const contracts = await getOrganizationContractsService(params.id);
        return NextResponse.json({ ok: true, contracts });
    } catch (e: any) {
        console.error('GET Contracts error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN') {
            await writeAuditLog(
                null, user.id, 'CONTRACT_MUTATION_DENIED', 'ORGANIZATION_CONTRACT', params.id,
                null, null, 'UI_ADMIN', user.role, params.id, null, 'Only ADMIN may mutate agency contracts',
                { method: 'POST', route: '/api/admin/agencies/[id]/contracts' }
            );
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const contract = await createOrganizationContractService(params.id, body);
        await writeAuditLog(
            null, user.id, 'CONTRACT_CREATED', 'ORGANIZATION_CONTRACT', contract.id,
            null, contract, 'UI_ADMIN', user.role, params.id, null, null,
            { phase43_run_id: body.phase43_run_id }
        );
        return NextResponse.json({ ok: true, contract });
    } catch (e: any) {
        console.error('POST Contracts error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN') {
            await writeAuditLog(
                null, user.id, 'CONTRACT_MUTATION_DENIED', 'ORGANIZATION_CONTRACT', params.id,
                null, null, 'UI_ADMIN', user.role, params.id, null, 'Only ADMIN may mutate agency contracts',
                { method: 'PUT', route: '/api/admin/agencies/[id]/contracts' }
            );
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { id: contractId, ...data } = body;
        
        if (!contractId) return NextResponse.json({ ok: false, error: { message: 'ID required', code: 'BAD_REQUEST' } }, { status: 400 });

        const contract = await updateOrganizationContractService(contractId, params.id, data);
        await writeAuditLog(
            null, user.id, 'CONTRACT_UPDATED', 'ORGANIZATION_CONTRACT', contract.id,
            null, contract, 'UI_ADMIN', user.role, params.id, null, null,
            { phase43_run_id: data.phase43_run_id }
        );
        return NextResponse.json({ ok: true, contract });
    } catch (e: any) {
        console.error('PUT Contracts error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    const user = await requireUser();
    if (user.role !== 'ADMIN') {
        await writeAuditLog(
            null, user.id, 'CONTRACT_MUTATION_DENIED', 'ORGANIZATION_CONTRACT', params.id,
            null, null, 'UI_ADMIN', user.role, params.id, null, 'Only ADMIN may mutate agency contracts',
            { method: 'PATCH', route: '/api/admin/agencies/[id]/contracts' }
        );
        return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: { message: 'Method Not Allowed', code: 'METHOD_NOT_ALLOWED' } }, { status: 405 });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    const user = await requireUser();
    if (user.role !== 'ADMIN') {
        await writeAuditLog(
            null, user.id, 'CONTRACT_MUTATION_DENIED', 'ORGANIZATION_CONTRACT', params.id,
            null, null, 'UI_ADMIN', user.role, params.id, null, 'Only ADMIN may mutate agency contracts',
            { method: 'DELETE', route: '/api/admin/agencies/[id]/contracts' }
        );
        return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: { message: 'Method Not Allowed', code: 'METHOD_NOT_ALLOWED' } }, { status: 405 });
}
