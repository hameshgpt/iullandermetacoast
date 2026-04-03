import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { s3Client } from '@/lib/storage/s3-client';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AppErrorCodes } from '@/lib/validators/shared';
import { requireCapability, permissions } from '@/lib/auth/require-role';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';


const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.documents.create);
        const { filename, mime_type, byte_size, entity_type, entity_id } = await req.json();

        // 1. Initial Validation Guards
        if (!ALLOWED_MIME_TYPES.includes(mime_type)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid file type. Only PDF, JPG, PNG allowed.', code: AppErrorCodes.VALIDATION_ERROR } }, { status: 400 });
        }
        if (byte_size > MAX_FILE_SIZE) {
            return NextResponse.json({ ok: false, error: { message: 'File size exceeds 15MB limit.', code: AppErrorCodes.VALIDATION_ERROR } }, { status: 400 });
        }
        
        if (user.role === 'AGENT') {
            let authorized = false;
            if (entity_type === 'CLIENT') {
                const { rowCount } = await pool.query('SELECT 1 FROM clients WHERE id=$1 AND assigned_agent_id=$2', [entity_id, user.id]);
                authorized = rowCount! > 0;
            } else if (entity_type === 'LEAD') {
                const { rowCount } = await pool.query('SELECT 1 FROM leads WHERE id=$1 AND assigned_agent_id=$2', [entity_id, user.id]);
                authorized = rowCount! > 0;
            } else if (entity_type === 'APPLICATION') {
                const { rowCount } = await pool.query('SELECT 1 FROM applications WHERE id=$1 AND agent_id=$2', [entity_id, user.id]);
                authorized = rowCount! > 0;
            } else if (entity_type === 'POLICY') {
                const { rowCount } = await pool.query('SELECT 1 FROM policies WHERE id=$1 AND owner_user_id=$2', [entity_id, user.id]);
                authorized = rowCount! > 0;
            }
            if (!authorized) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized entity target for document presign.', code: AppErrorCodes.FORBIDDEN } }, { status: 403 });
            }
        }
        
        const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, '');
        const uuid = crypto.randomUUID();
        
        // Namespaced explicitly by entity.
        const s3Key = `documents/${entity_type.toUpperCase()}/${entity_id}/${uuid}-${safeFilename}`;

        if (!process.env.AWS_S3_BUCKET_NAME) {
            throw new Error('FATAL: AWS_S3_BUCKET_NAME is not configured.');
        }

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: s3Key,
            ContentType: mime_type,
            ContentLength: byte_size
        });

        // 300 seconds expiration.
        const presignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

        return NextResponse.json({ ok: true, data: { presignedUrl, s3Key, mime_type, byte_size, filename } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message, code: e.code || AppErrorCodes.INTERNAL_ERROR } }, { status: e.status || 500 });
    }
}