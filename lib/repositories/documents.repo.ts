import { PoolClient } from 'pg';
import { CreateDocumentInput, DocumentDto, DocumentListFilters } from '../validators/documents';

export const DOCUMENT_PUBLIC_PROJECTION = `
    id, uploaded_by_user_id, entity_type, entity_id, filename AS file_name, mime_type, file_size_bytes, storage_key, created_at
`;

export async function insertDocument(
    client: PoolClient, 
    data: CreateDocumentInput & { uploaded_by_user_id: string }
): Promise<DocumentDto> {
    const { rows } = await client.query(
        `INSERT INTO documents 
         (uploaded_by_user_id, entity_type, entity_id, filename, mime_type, file_size_bytes, storage_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7) 
         RETURNING ${DOCUMENT_PUBLIC_PROJECTION};`,
        [data.uploaded_by_user_id, data.entity_type, data.entity_id, data.file_name, data.mime_type, data.file_size_bytes, data.storage_key]
    );
    return rows[0] as DocumentDto;
}

export async function fetchDocumentsList(
    client: PoolClient, 
    filters: DocumentListFilters
): Promise<{ items: DocumentDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    const { rows } = await client.query(
        `SELECT ${DOCUMENT_PUBLIC_PROJECTION}, COUNT(*) OVER() AS __total_count FROM documents 
         WHERE entity_type = $1 AND entity_id = $2
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $3 OFFSET $4`, 
        [filters.entityType, filters.entityId, filters.pageSize, offset]
    );
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    const items = rows.map((r: any) => {
        const { __total_count, ...doc } = r;
        return doc as DocumentDto;
    });
    return { items, total }; 
}
