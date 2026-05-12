import { pool } from '@/lib/db/pool';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export interface CreateDocumentParams {
    organization_id: string;
    uploaded_by: string;
    storage_provider?: string;
    storage_key: string;
    file_url: string;
    file_name: string;
    file_extension?: string | null;
    mime_type?: string | null;
    file_size_bytes?: number | null;
    document_type?: string;
    attachment_kind?: string | null;
    title?: string | null;
    description?: string | null;
    tags?: any | null;
    source?: string;
    content_hash?: string | null;
}

export async function createDocumentRecord(params: CreateDocumentParams, actorId: string) {
    const { rows } = await pool.query(`
        INSERT INTO documents (
            organization_id, uploaded_by, storage_provider, storage_key, file_url,
            file_name, file_extension, mime_type, file_size_bytes, document_type,
            attachment_kind, title, description, tags, source, content_hash
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING *
    `, [
        params.organization_id, params.uploaded_by, params.storage_provider || 'AWS_S3', params.storage_key, params.file_url,
        params.file_name, params.file_extension || null, params.mime_type || null, params.file_size_bytes || null, params.document_type || 'OTHER',
        params.attachment_kind || null, params.title || null, params.description || null, params.tags ? JSON.stringify(params.tags) : null,
        params.source || 'MANUAL_UPLOAD', params.content_hash || null
    ]);

    const doc = rows[0];

    await writeAuditLog(null, actorId, 'DOCUMENT_CREATED', 'USER', actorId, null, {
        file_name: params.file_name,
        document_type: params.document_type
    }, 'UI_AGENT');

    return doc;
}

export async function linkDocumentToEntity(documentId: string, linkedEntityType: string, linkedEntityId: string, actorId: string, orgId: string) {
    let link;
    try {
        const { rows } = await pool.query(`
            INSERT INTO document_links (document_id, linked_entity_type, linked_entity_id)
            VALUES ($1, $2, $3)
            RETURNING *
        `, [documentId, linkedEntityType, linkedEntityId]);
        link = rows[0];
    } catch (e: any) {
        if (e.code === '23505') {
            return { action: 'DEDUPED' };
        }
        throw e;
    }

    await writeAuditLog(null, actorId, 'DOCUMENT_LINKED', linkedEntityType, linkedEntityId, null, {
        document_id: documentId
    }, 'UI_AGENT');

    return link;
}

export async function unlinkDocumentFromEntity(documentId: string, linkedEntityType: string, linkedEntityId: string, actorId: string, orgId: string) {
    const { rowCount } = await pool.query(`
        DELETE FROM document_links 
        WHERE document_id = $1 AND linked_entity_type = $2 AND linked_entity_id = $3
    `, [documentId, linkedEntityType, linkedEntityId]);

    if (rowCount && rowCount > 0) {
        await writeAuditLog(null, actorId, 'DOCUMENT_UNLINKED', linkedEntityType, linkedEntityId, null, {
            document_id: documentId
        }, 'UI_AGENT');
    }
    return rowCount;
}

export async function getDocumentDetail(documentId: string, orgId: string) {
    const { rows } = await pool.query(`
        SELECT d.*, u.first_name as uploader_first, u.last_name as uploader_last 
        FROM documents d
        JOIN users u ON d.uploaded_by = u.id
        WHERE d.id = $1 AND d.organization_id = $2
    `, [documentId, orgId]);
    return rows[0] || null;
}

export async function getDocumentsByEntity(linkedEntityType: string, linkedEntityId: string, orgId: string) {
    let orgCheck = '';
    const queryParams = [linkedEntityType, linkedEntityId];
    if (orgId) {
        orgCheck = 'AND d.organization_id = $3';
        queryParams.push(orgId);
    }
    const { rows } = await pool.query(`
        SELECT d.*, l.id as link_id, u.first_name as uploader_first, u.last_name as uploader_last
        FROM documents d
        JOIN document_links l ON d.id = l.document_id
        JOIN users u ON d.uploaded_by = u.id
        WHERE l.linked_entity_type = $1 AND l.linked_entity_id = $2 ${orgCheck}
        ORDER BY d.uploaded_at DESC
    `, queryParams);
    return rows;
}

export async function archiveDocument(documentId: string, actorId: string, orgId: string) {
    const { rows } = await pool.query(`
        UPDATE documents SET is_archived = true, updated_at = NOW()
        WHERE id = $1 AND organization_id = $2
        RETURNING *
    `, [documentId, orgId]);

    const doc = rows[0];
    if (doc) {
        await writeAuditLog(null, actorId, 'DOCUMENT_ARCHIVED', 'USER', actorId, null, {}, 'UI_AGENT');
    }
    return doc;
}

// Internal Search Documents (Org-Aware)
export async function searchDocuments(orgId: string | null | undefined, params: { q?: string, type?: string, limit?: number, offset?: number }) {
    const limit = params.limit || 50;
    const offset = params.offset || 0;
    
    let query = `
        SELECT d.*, u.first_name as uploader_first, u.last_name as uploader_last, COUNT(*) OVER() as full_count
        FROM documents d
        JOIN users u ON d.uploaded_by = u.id
        WHERE ($1::uuid IS NULL OR d.organization_id = $1::uuid) AND d.is_archived = false
    `;
    const sqlParams: any[] = [orgId || null];

    if (params.q) {
        sqlParams.push(`%${params.q}%`);
        query += ` AND d.file_name ILIKE $${sqlParams.length}`;
    }

    if (params.type) {
        sqlParams.push(params.type);
        query += ` AND d.document_type = $${sqlParams.length}`;
    }

    query += ` ORDER BY d.uploaded_at DESC`;
    
    sqlParams.push(limit);
    query += ` LIMIT $${sqlParams.length}`;
    sqlParams.push(offset);
    query += ` OFFSET $${sqlParams.length}`;

    const { rows } = await pool.query(query, sqlParams);
    
    const totalCount = parseInt(rows[0]?.full_count || '0', 10);
    const cleanedRows = rows.map(r => {
        const { full_count, ...rest } = r;
        return rest;
    });

    return {
        data: cleanedRows,
        meta: { limit, offset, total_count: totalCount, has_more: offset + limit < totalCount }
    };
}
