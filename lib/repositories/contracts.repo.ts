import { PoolClient } from 'pg';

export type OrganizationContractDto = {
    id: string;
    organization_id: string;
    carrier_id: string;
    carrier_name?: string;
    product_type: string;
    top_contract_percent: string;
    allowed_agency_retention_percent: string | null;
    effective_start_date: string;
    effective_end_date: string | null;
    is_active: boolean;
    carrier_product_name: string | null;
    ffl_contract_level: string | null;
    is_manual_override: boolean;
    manual_override_reason: string | null;
    source_grid_id: string | null;
    created_at: Date;
    updated_at: Date;
};

export type CreateOrganizationContractInput = {
    carrier_id: string;
    product_type: string;
    top_contract_percent: number;
    allowed_agency_retention_percent: number | null;
    effective_start_date: string;
    effective_end_date?: string | null;
    carrier_product_name?: string | null;
    ffl_contract_level?: number | null;
    is_manual_override?: boolean;
    manual_override_reason?: string | null;
    source_grid_id?: string | null;
};

export async function fetchOrganizationContracts(
    client: PoolClient,
    organizationId: string
): Promise<OrganizationContractDto[]> {
    const { rows } = await client.query(`
        SELECT oc.*, c.name as carrier_name
        FROM organization_contracts oc
        JOIN carriers c ON oc.carrier_id = c.id
        WHERE oc.organization_id = $1
        ORDER BY oc.is_active DESC, oc.effective_start_date DESC
    `, [organizationId]);
    return rows;
}

export async function insertOrganizationContract(
    client: PoolClient,
    organizationId: string,
    data: CreateOrganizationContractInput
): Promise<OrganizationContractDto> {
    const { rows } = await client.query(`
        INSERT INTO organization_contracts
        (organization_id, carrier_id, product_type, top_contract_percent, allowed_agency_retention_percent, effective_start_date, effective_end_date, is_active, carrier_product_name, ffl_contract_level, is_manual_override, manual_override_reason, source_grid_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, $10, $11, $12)
        RETURNING *
    `, [
        organizationId,
        data.carrier_id,
        data.product_type,
        data.top_contract_percent,
        data.allowed_agency_retention_percent || null,
        data.effective_start_date,
        data.effective_end_date || null,
        data.carrier_product_name || null,
        data.ffl_contract_level || null,
        data.is_manual_override || false,
        data.manual_override_reason || null,
        data.source_grid_id || null
    ]);
    return rows[0];
}

export async function updateOrganizationContract(
    client: PoolClient,
    id: string,
    organizationId: string,
    data: Partial<CreateOrganizationContractInput> & { is_active?: boolean }
): Promise<OrganizationContractDto> {
    const updates: string[] = [];
    const values: any[] = [id, organizationId];
    let idx = 3;

    if (data.top_contract_percent !== undefined) { updates.push(`top_contract_percent = $${idx++}`); values.push(data.top_contract_percent); }
    if (data.allowed_agency_retention_percent !== undefined) { updates.push(`allowed_agency_retention_percent = $${idx++}`); values.push(data.allowed_agency_retention_percent); }
    if (data.effective_start_date !== undefined) { updates.push(`effective_start_date = $${idx++}`); values.push(data.effective_start_date); }
    if (data.effective_end_date !== undefined) { updates.push(`effective_end_date = $${idx++}`); values.push(data.effective_end_date); }
    if (data.is_active !== undefined) { updates.push(`is_active = $${idx++}`); values.push(data.is_active); }
    if (data.carrier_product_name !== undefined) { updates.push(`carrier_product_name = $${idx++}`); values.push(data.carrier_product_name); }
    if (data.ffl_contract_level !== undefined) { updates.push(`ffl_contract_level = $${idx++}`); values.push(data.ffl_contract_level); }
    if (data.is_manual_override !== undefined) { updates.push(`is_manual_override = $${idx++}`); values.push(data.is_manual_override); }
    if (data.manual_override_reason !== undefined) { updates.push(`manual_override_reason = $${idx++}`); values.push(data.manual_override_reason); }
    if (data.source_grid_id !== undefined) { updates.push(`source_grid_id = $${idx++}`); values.push(data.source_grid_id); }

    updates.push(`updated_at = NOW()`);

    const { rows } = await client.query(`
        UPDATE organization_contracts
        SET ${updates.join(', ')}
        WHERE id = $1 AND organization_id = $2
        RETURNING *
    `, values);

    if (!rows.length) throw new Error("Contract not found");
    return rows[0];
}
