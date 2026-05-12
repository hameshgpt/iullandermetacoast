import { pool } from '@/lib/db/pool';
import { 
    fetchOrganizationContracts, 
    insertOrganizationContract, 
    updateOrganizationContract,
    CreateOrganizationContractInput
} from '../repositories/contracts.repo';

export async function getOrganizationContractsService(organizationId: string) {
    const client = await pool.connect();
    try {
        return await fetchOrganizationContracts(client, organizationId);
    } finally {
        client.release();
    }
}

export async function createOrganizationContractService(organizationId: string, data: CreateOrganizationContractInput) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        // The DB trigger `trg_prevent_overlap_org_contracts` natively enforces overlap prevention.
        // We just let the DB reject if there's an issue. But we could also auto-close old ones if preferred.
        // The user requirements explicitly stated "do not allow silent destructive edits to active production rules"
        // and "preserve overlap-prevention rules already built".
        
        const contract = await insertOrganizationContract(client, organizationId, data);
        
        await client.query('COMMIT');
        return contract;
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}

export async function updateOrganizationContractService(
    id: string, 
    organizationId: string, 
    data: Partial<CreateOrganizationContractInput> & { is_active?: boolean }
) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const contract = await updateOrganizationContract(client, id, organizationId, data);
        await client.query('COMMIT');
        return contract;
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}
