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
        (organization_id, carrier_id, product_type, top_contract_percent, allowed_agency_retention_percent, effective_start_date, effective_end_date, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, true)
        RETURNING *
    `, [
        organizationId,
        data.carrier_id,
        data.product_type,
        data.top_contract_percent,
        data.allowed_agency_retention_percent || null,
        data.effective_start_date,
        data.effective_end_date || null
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
