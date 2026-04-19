import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { enforceAgentOwnershipScope } from '@/lib/auth/scope-enforcer';
import { s3Client } from '@/lib/storage/s3-client';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AppErrorCodes } from '@/lib/validators/shared';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        // Fetch document metadata to evaluate authorization constraints
        const { rows, rowCount } = await pool.query(
            'SELECT entity_type, entity_id, storage_key, filename FROM documents WHERE id = $1',
            [params.id]
        );

        if (!rowCount) {
            return NextResponse.json({ ok: false, error: { message: 'Document not found.', code: AppErrorCodes.NOT_FOUND } }, { status: 404 });
        }

        const doc = rows[0];

        // Authorization Gateway (Matches presign-upload)
        let targetAgentId = null;
        if (doc.entity_type === 'CLIENT') {
            const { rows } = await pool.query('SELECT assigned_agent_id FROM clients WHERE id=$1', [doc.entity_id]);
            targetAgentId = rows[0]?.assigned_agent_id;
        } else if (doc.entity_type === 'LEAD') {
            const { rows } = await pool.query('SELECT assigned_agent_id FROM leads WHERE id=$1', [doc.entity_id]);
            targetAgentId = rows[0]?.assigned_agent_id;
        } else if (doc.entity_type === 'APPLICATION') {
            const { rows } = await pool.query('SELECT agent_id FROM applications WHERE id=$1', [doc.entity_id]);
            targetAgentId = rows[0]?.agent_id;
        } else if (doc.entity_type === 'POLICY') {
            const { rows } = await pool.query('SELECT agent_id FROM policies WHERE id=$1', [doc.entity_id]);
            targetAgentId = rows[0]?.agent_id;
        }

        if (targetAgentId === null) {
            return NextResponse.json({ ok: false, error: { message: 'Entity target missing or unresolvable.', code: AppErrorCodes.NOT_FOUND } }, { status: 404 });
        }

        try {
            await enforceAgentOwnershipScope(pool as any, user, targetAgentId);
        } catch (authError: any) {
            return NextResponse.json({ ok: false, error: { message: authError.message || 'Unauthorized.', code: authError.code || AppErrorCodes.FORBIDDEN } }, { status: authError.status || 403 });
        }

        if (!process.env.AWS_S3_BUCKET_NAME) {
            throw new Error('FATAL: AWS_S3_BUCKET_NAME is not configured.');
        }

        const command = new GetObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: doc.storage_key,
            ResponseContentDisposition: `attachment; filename="${doc.filename}"`
        });

        // Generate Presigned URL for Download
        const presignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

        return NextResponse.json({ ok: true, data: { presignedUrl, filename: doc.filename } });

    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: e.code || AppErrorCodes.INTERNAL_ERROR } }, { status: e.status || 500 });
    }
}
