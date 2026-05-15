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
        return NextResponse.json({ ok: true, contracts, isAdmin: user.role === 'ADMIN' });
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
        
        // Map UI max_agency_comp_percent back to top_contract_percent if present
        if (body.max_agency_comp_percent !== undefined) {
            body.top_contract_percent = body.max_agency_comp_percent;
        }

        if (!body.carrier_product_name) {
             return NextResponse.json({ ok: false, error: { message: 'carrier_product_name is required', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        body.is_manual_override = true; // Any POST to this manual endpoint is considered a manual override

        const contract = await createOrganizationContractService(params.id, body);
        await writeAuditLog(
            null, user.id, 'CONTRACT_CREATED', 'ORGANIZATION_CONTRACT', contract.id,
            null, contract, 'UI_ADMIN', user.role, params.id, null, 'Manual contract creation',
            { phase53_run_id: body.phase53_run_id }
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
        
        // Map UI max_agency_comp_percent back to top_contract_percent if present
        if (data.max_agency_comp_percent !== undefined) {
            data.top_contract_percent = data.max_agency_comp_percent;
        }

        if (!contractId) return NextResponse.json({ ok: false, error: { message: 'ID required', code: 'BAD_REQUEST' } }, { status: 400 });

        if (data.top_contract_percent !== undefined) {
            data.is_manual_override = true;
        }

        const contract = await updateOrganizationContractService(contractId, params.id, data);
        await writeAuditLog(
            null, user.id, 'CONTRACT_UPDATED', 'ORGANIZATION_CONTRACT', contract.id,
            null, contract, 'UI_ADMIN', user.role, params.id, null, 'Manual contract update',
            { phase53_run_id: data.phase53_run_id }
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
