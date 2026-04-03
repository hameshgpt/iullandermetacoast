import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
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
        if (user.role === 'AGENT') {
            let authorized = false;
            if (doc.entity_type === 'CLIENT') {
                const { rowCount } = await pool.query('SELECT 1 FROM clients WHERE id=$1 AND assigned_agent_id=$2', [doc.entity_id, user.id]);
                authorized = rowCount! > 0;
            } else if (doc.entity_type === 'LEAD') {
                const { rowCount } = await pool.query('SELECT 1 FROM leads WHERE id=$1 AND assigned_agent_id=$2', [doc.entity_id, user.id]);
                authorized = rowCount! > 0;
            } else if (doc.entity_type === 'APPLICATION') {
                const { rowCount } = await pool.query('SELECT 1 FROM applications WHERE id=$1 AND agent_id=$2', [doc.entity_id, user.id]);
                authorized = rowCount! > 0;
            } else if (doc.entity_type === 'POLICY') {
                const { rowCount } = await pool.query('SELECT 1 FROM policies WHERE id=$1 AND owner_user_id=$2', [doc.entity_id, user.id]);
                authorized = rowCount! > 0;
            }
            if (!authorized) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized entity target for document retrieval.', code: AppErrorCodes.FORBIDDEN } }, { status: 403 });
            }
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
        return NextResponse.json({ ok: false, error: { message: e.message, code: e.code || AppErrorCodes.INTERNAL_ERROR } }, { status: e.status || 500 });
    }
}
