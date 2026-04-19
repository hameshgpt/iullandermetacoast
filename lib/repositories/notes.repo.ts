import { PoolClient } from 'pg';
import { CreateNoteInput, UpdateNoteInput, NoteDto, NoteListFilters } from '../validators/notes';

export const NOTE_PUBLIC_PROJECTION = `
    id, author_user_id, entity_type, entity_id, body, visibility, created_at, updated_at
`;

export async function insertNote(
    client: PoolClient, 
    data: CreateNoteInput & { author_user_id: string }
): Promise<NoteDto> {
    const { rows } = await client.query(
        `INSERT INTO notes 
         (author_user_id, entity_type, entity_id, body, visibility)
         VALUES ($1, $2, $3, $4, $5) 
         RETURNING ${NOTE_PUBLIC_PROJECTION};`,
        [data.author_user_id, data.entity_type, data.entity_id, data.body, data.visibility]
    );
    return rows[0] as NoteDto;
}

export async function updateNote(client: PoolClient, id: string, data: UpdateNoteInput): Promise<NoteDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.body) { updates.push(`body = $${idx++}`); values.push(data.body); }
    if (data.visibility) { updates.push(`visibility = $${idx++}`); values.push(data.visibility); }
    
    updates.push(`updated_at = NOW()`);
    
    const { rows } = await client.query(
        `UPDATE notes SET ${updates.join(', ')} WHERE id = $1 RETURNING ${NOTE_PUBLIC_PROJECTION};`, 
        values
    );
    return rows[0] as NoteDto;
}

export async function getNoteById(client: PoolClient, id: string): Promise<NoteDto | null> {
    const { rows } = await client.query(`SELECT ${NOTE_PUBLIC_PROJECTION} FROM notes WHERE id = $1`, [id]);
    return (rows[0] as NoteDto) || null;
}

export async function fetchNotesList(
    client: PoolClient, 
    filters: NoteListFilters,
    restrictManagementVisibility: boolean = false
): Promise<{ items: NoteDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    let queryClause = `WHERE entity_type = $1 AND entity_id = $2`;
    let params: any[] = [filters.entityType, filters.entityId];

    if (restrictManagementVisibility) {
        queryClause += ` AND visibility != 'MANAGEMENT_ONLY'`;
    }

    params.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT ${NOTE_PUBLIC_PROJECTION}, COUNT(*) OVER() AS __total_count FROM notes 
         ${queryClause}
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $3 OFFSET $4`, 
        params
    );
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    return { items: rows as NoteDto[], total }; 
}
