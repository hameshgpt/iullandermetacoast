import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getOrganizationContractsService, createOrganizationContractService, updateOrganizationContractService } from '@/lib/services/contracts.service';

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
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const contract = await createOrganizationContractService(params.id, body);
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
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { id: contractId, ...data } = body;
        
        if (!contractId) return NextResponse.json({ ok: false, error: { message: 'ID required', code: 'BAD_REQUEST' } }, { status: 400 });

        const contract = await updateOrganizationContractService(contractId, params.id, data);
        return NextResponse.json({ ok: true, contract });
    } catch (e: any) {
        console.error('PUT Contracts error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
