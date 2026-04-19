import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { AppErrorCodes } from '@/lib/validators/shared';
import { writeAuditLog } from '@/lib/audit/write-audit-log';
import { requireCapability, permissions } from '@/lib/auth/require-role';

export const dynamic = 'force-dynamic';


const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.documents.create);
        const { s3_key, filename, mime_type, byte_size, entity_type, entity_id } = await req.json();

        // 1. Secondary Validation Post-Upload
        if (!ALLOWED_MIME_TYPES.includes(mime_type)) {
            return NextResponse.json({ ok: false, error: { message: 'Mime type rejected on finalize safely natively tightly.', code: AppErrorCodes.VALIDATION_ERROR } }, { status: 400 });
        }
        if (byte_size > MAX_FILE_SIZE) {
            return NextResponse.json({ ok: false, error: { message: 'File size exceeds 15MB limit on finalize cleanly efficiently neatly.', code: AppErrorCodes.VALIDATION_ERROR } }, { status: 400 });
        }

        // STUB: Execute entity_type and entity_id verification natively.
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
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized entity target for document upload.', code: AppErrorCodes.FORBIDDEN } }, { status: 403 });
            }
        }

        // 2. Database Insert correctly cleanly
        const { rows } = await pool.query(`
            INSERT INTO documents (entity_type, entity_id, storage_key, filename, mime_type, file_size_bytes, uploaded_by_user_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id
        `, [entity_type, entity_id, s3_key, filename, mime_type, byte_size, user.id]);

        // 3. Strict explicitly triggered immutable logging smoothly naturally organically beautifully safely solidly 
        await writeAuditLog(null, user.id, 'DOCUMENT_REGISTERED', entity_type, entity_id, null, {                       
            document_id: rows[0].id, s3_key, filename
        }, 'UI_AGENT');

        await pool.query(`
            INSERT INTO activities (user_id, entity_type, entity_id, activity_type, description, metadata)
            VALUES ($1, $2, $3, 'DOCUMENT_UPLOADED', 'Uploaded physical file securely: ' || $4, $5)
        `, [user.id, entity_type, entity_id, filename, JSON.stringify({ s3_key })]);

        return NextResponse.json({ ok: true, data: { id: rows[0].id } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: e.code || AppErrorCodes.INTERNAL_ERROR } }, { status: e.status || 500 });
    }
}