import { PoolClient } from 'pg';
import { CreateCarrierImportInput, CarrierImportDto, CarrierImportListFilters, CarrierImportRowDto } from '../validators/carrier-imports';

export async function insertCarrierImport(
    client: PoolClient, 
    data: CreateCarrierImportInput & { uploaded_by_user_id: string }
): Promise<CarrierImportDto> {
    const { rows } = await client.query(
        `INSERT INTO carrier_imports 
         (carrier_id, uploaded_by_user_id, file_name, storage_key, statement_date, status, total_rows, matched_rows, unmatched_rows)
         VALUES ($1, $2, $3, $4, $5, 'PENDING', 0, 0, 0) 
         RETURNING *;`,
        [data.carrier_id, data.uploaded_by_user_id, data.file_name, data.storage_key, data.statement_date || null]
    );
    return rows[0] as CarrierImportDto;
}

export async function updateCarrierImportStatus(
    client: PoolClient, 
    id: string, 
    status: string,
    counterUpdates?: { total?: number, matched?: number, unmatched?: number }
): Promise<CarrierImportDto> {
    const updates: string[] = [`status = $2`, `updated_at = NOW()`];
    const values: any[] = [id, status];
    let idx = 3;

    if (counterUpdates?.total !== undefined) { updates.push(`total_rows = $${idx++}`); values.push(counterUpdates.total); }
    if (counterUpdates?.matched !== undefined) { updates.push(`matched_rows = $${idx++}`); values.push(counterUpdates.matched); }
    if (counterUpdates?.unmatched !== undefined) { updates.push(`unmatched_rows = $${idx++}`); values.push(counterUpdates.unmatched); }

    const { rows } = await client.query(
        `UPDATE carrier_imports SET ${updates.join(', ')} WHERE id = $1 RETURNING *;`, 
        values
    );
    return rows[0] as CarrierImportDto;
}

export async function getCarrierImportById(client: PoolClient, id: string): Promise<CarrierImportDto | null> {
    const { rows } = await client.query(`SELECT * FROM carrier_imports WHERE id = $1`, [id]);
    return (rows[0] as CarrierImportDto) || null;
}

export async function fetchCarrierImportsList(
    client: PoolClient, 
    filters: CarrierImportListFilters
): Promise<{ items: CarrierImportDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    if (filters.status) { queryClause += `AND status = $${idx++} `; values.push(filters.status); }
    if (filters.carrierId) { queryClause += `AND carrier_id = $${idx++} `; values.push(filters.carrierId); }

    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT *, COUNT(*) OVER() AS __total_count FROM carrier_imports 
         ${queryClause}
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $${idx} OFFSET $${idx + 1}`, values
    );
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    return { items: rows as CarrierImportDto[], total }; 
}

// --- ROW LEVEL ACTIONS ---
export async function getCarrierImportRowById(client: PoolClient, id: string): Promise<CarrierImportRowDto | null> {
    const { rows } = await client.query(`SELECT * FROM carrier_import_rows WHERE id = $1`, [id]);
    return (rows[0] as CarrierImportRowDto) || null;
}

export async function updateCarrierImportRowStatus(
    client: PoolClient,
    id: string,
    match_status: string,
    matched_policy_id: string | null = null,
    matched_commission_id: string | null = null
): Promise<CarrierImportRowDto> {
    const { rows } = await client.query(
        `UPDATE carrier_import_rows 
         SET match_status = $2, matched_policy_id = $3, matched_commission_id = $4, updated_at = NOW()
         WHERE id = $1 RETURNING *;`,
        [id, match_status, matched_policy_id, matched_commission_id]
    );
    return rows[0] as CarrierImportRowDto;
}
