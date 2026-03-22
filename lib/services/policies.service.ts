import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreatePolicyInput, UpdatePolicyInput, PolicyListFilters, PolicyDto } from '../validators/policies';
import { insertPolicy, updatePolicy, getPolicyById, fetchPoliciesList } from '../repositories/policies.repo';
import { getApplicationById } from '../repositories/applications.repo';
import { seedInitialCommissionBlock } from '../repositories/commissions.repo';
import { encryptString } from '../security/crypto';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

// Admin/Ops only
export async function createPolicyService(user: AppUser, payload: CreatePolicyInput): Promise<PolicyDto> {
    return await withDbSessionContext(user, async (client) => {
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            throw new ApiErrorResponse('Only operational management can issue definitive Policy instances.', AppErrorCodes.FORBIDDEN, 403);
        }

        // Extremely rigorous Application/Policy Consistency Checks
        const application = await getApplicationById(client, payload.application_id);
        if (!application) throw new ApiErrorResponse('Dependent Application not found for Policy mapping.', AppErrorCodes.NOT_FOUND, 404);

        // Encryption Boundary prevents raw injection over wire
        const encryptedPolicyNumber = encryptString(payload.policy_number);

        // Implicit native injection enforcing physical data rules explicitly.
        const repoPayload = {
            ...payload,
            encrypted_policy_number: encryptedPolicyNumber,
            agent_id: application.agent_id,
            client_id: application.client_id,
            carrier_id: application.carrier_id,
            product_type: application.product_type,
            face_amount: application.face_amount ? Number(application.face_amount) : null,
            monthly_premium: Number(application.monthly_premium),
            annual_premium: Number(application.annual_premium)
        };
        
        const record = await insertPolicy(client, repoPayload);

        // Seed correlated Commission layer
        const seed = await seedInitialCommissionBlock(client, record.id, application.agent_id);

        await writeAuditLog(client, user.id, 'POLICY_CREATED', 'POLICY', record.id, null, { ...record, encrypted_policy_number: true }, 'UI_ADMIN');
        await writeAuditLog(client, user.id, 'COMMISSION_SEEDED', 'COMMISSION', seed.id, null, seed, 'SYSTEM_AUTOMATION');
        
        await writeActivity(client, user.id, 'APPLICATION', application.id, 'POLICY_BOUND', `Application securely bound to newly issued Policy.`);
        await writeActivity(client, user.id, 'POLICY', record.id, 'CREATED', `Internal Policy Tracking instantiated dynamically.`);

        return record;
    });
}

export async function updatePolicyService(user: AppUser, id: string, payload: UpdatePolicyInput): Promise<PolicyDto> {
    return await withDbSessionContext(user, async (client) => {
        if (!['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
            throw new ApiErrorResponse('Only backend operations can process Policy structure changes.', AppErrorCodes.FORBIDDEN, 403);
        }

        const existingPolicy = await getPolicyById(client, id);
        if (!existingPolicy) throw new ApiErrorResponse('Policy not found', AppErrorCodes.NOT_FOUND, 404);

        const updatedPolicy = await updatePolicy(client, id, payload);

        await writeAuditLog(client, user.id, 'POLICY_UPDATED', 'POLICY', id, existingPolicy, updatedPolicy, 'UI_ADMIN');
        // Activity Log for significant structural changes
        if (payload.status) {
            await writeActivity(client, user.id, 'POLICY', id, 'STATUS_UPDATED', `Policy Status transitioned to ${payload.status}`);
        }

        return updatedPolicy;
    });
}

export async function getPolicyService(user: AppUser, id: string) {
    return await withDbSessionContext(user, async (client) => {
        const result = await getPolicyById(client, id);
        if (!result) throw new ApiErrorResponse('Policy unresolvable or access denied.', AppErrorCodes.NOT_FOUND, 404);
        return result;
    });
}

export async function listPoliciesService(user: AppUser, filters: PolicyListFilters) {
   return await withDbSessionContext(user, async (client) => {
        return await fetchPoliciesList(client, filters);
   });
}
