import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateUnifiedDealInput } from '../validators/deals';
import { insertClient } from '../repositories/clients.repo';
import { insertApplication } from '../repositories/applications.repo';
import { encryptString, decryptString } from '../security/crypto';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function createUnifiedDealService(user: AppUser, payload: CreateUnifiedDealInput) {
    if (!payload.policy?.policy_number?.trim() || !payload.policy?.effective_date?.trim() || isNaN(Date.parse(payload.policy.effective_date))) {
         throw new ApiErrorResponse('Policy Number and valid Effective Date strictly required natively.', AppErrorCodes.VALIDATION_ERROR, 400);
    }
    if (!payload.application?.previous_carrier_id) {
         throw new ApiErrorResponse('Previous Carrier is strictly required natively.', AppErrorCodes.VALIDATION_ERROR, 400);
    }

    return await withDbSessionContext(user, async (client) => {
        const carrierCheck = await client.query(`SELECT id, classification FROM carriers WHERE id IN ($1, $2)`, [payload.application.carrier_id, payload.application.previous_carrier_id]);
        const writingCarrier = carrierCheck.rows.find(r => r.id === payload.application.carrier_id);
        if (!writingCarrier || writingCarrier.classification !== 'agency_writing') {
            throw new ApiErrorResponse('Writing Carrier must be an Agency Writing carrier natively.', AppErrorCodes.VALIDATION_ERROR, 400);
        }
        const prevCarrier = carrierCheck.rows.find(r => r.id === payload.application.previous_carrier_id);
        if (!prevCarrier || prevCarrier.classification !== 'intercept_target') {
            throw new ApiErrorResponse('Previous Carrier must be an Intercept Target carrier natively.', AppErrorCodes.VALIDATION_ERROR, 400);
        }

        // CLIENT INSERTION
        if (payload.client.email) payload.client.email = payload.client.email.toLowerCase();
        const encryptedDob = payload.client.date_of_birth ? encryptString(payload.client.date_of_birth) : null;
        
        let assignedAgentId = user.id;
        if (payload.client.assigned_agent_id && payload.client.assigned_agent_id !== user.id) {
             if (['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
                 assignedAgentId = payload.client.assigned_agent_id;
             } else {
                 throw new ApiErrorResponse('Agents cannot transfer client ownership.', AppErrorCodes.FORBIDDEN, 403);
             }
        }

        let hash = 0;
        const hashStr = (payload.client.first_name + payload.client.last_name + payload.client.phone).toLowerCase();
        for (let i = 0; i < hashStr.length; i++) { hash = ((hash << 5) - hash) + hashStr.charCodeAt(i); hash |= 0; }
        await client.query('SELECT pg_advisory_xact_lock($1)', [hash]);

        const duplicateCheck = await client.query(
            "SELECT id FROM clients WHERE first_name = $1 AND last_name = $2 AND phone = $3 AND created_at > NOW() - INTERVAL '1 minute'",
            [payload.client.first_name, payload.client.last_name, payload.client.phone]
        );
        if (duplicateCheck.rowCount !== null && duplicateCheck.rowCount > 0) {
            throw new ApiErrorResponse('Duplicate client submission detected.', AppErrorCodes.VALIDATION_ERROR, 409);
        }

        const clientRecord = await insertClient(client, { ...payload.client, assigned_agent_id: assignedAgentId, encrypted_dob: encryptedDob });

        if (payload.client.source_lead_id) {
            await client.query(
                `UPDATE leads SET status = 'CLOSED', disposition = 'CONVERTED_TO_CLIENT', updated_at = NOW() WHERE id = $1`, 
                [payload.client.source_lead_id]
            );
            await writeAuditLog(client, user.id, 'LEAD_CONVERTED', 'LEAD', payload.client.source_lead_id, { status: 'ANY' }, { status: 'CLOSED', disposition: 'CONVERTED_TO_CLIENT' }, 'SYSTEM_AUTOMATION');
            await writeActivity(client, user.id, 'LEAD', payload.client.source_lead_id, 'CONVERTED_TO_CLIENT', `Lead successfully bonded to new Client Record ${clientRecord.id}`);
        }

        await writeAuditLog(client, user.id, 'CLIENT_CREATED', 'CLIENT', clientRecord.id, null, { ...clientRecord, encrypted_dob: !!encryptedDob }, 'UI_AGENT');
        await writeActivity(client, user.id, 'CLIENT', clientRecord.id, 'CREATED', `Client profile initialized from Unified Deal Flow.`);

        // APPLICATION INSERTION
        let appRecord = null;
        let policyRecord = null;
        if (payload.application) {
            const annualPremium = payload.application.monthly_premium * 12;
            const existingAnnualPremium = payload.application.existing_monthly_premium ? payload.application.existing_monthly_premium * 12 : undefined;
            
            appRecord = await insertApplication(client, { 
                ...payload.application, 
                client_id: clientRecord.id,
                assigned_agent_id: assignedAgentId,
                annual_premium: annualPremium,
                existing_annual_premium: existingAnnualPremium,
                is_eligible_for_ranking: payload.application.payment_timing === 'PAID_TODAY',
                submission_date: new Date().toISOString()
            });

            appRecord.status = 'APPROVED';
            await client.query(`UPDATE applications SET status = 'APPROVED' WHERE id = $1`, [appRecord.id]);

            await writeAuditLog(client, user.id, 'APPLICATION_CREATED', 'APPLICATION', appRecord.id, null, appRecord, 'UI_AGENT');
            await writeActivity(client, user.id, 'CLIENT', clientRecord.id, 'DEAL_ATTACHED', `New ${appRecord.product_type} deal instantiated for ${appRecord.monthly_premium}/mo.`);

            // Inline Policy Binder for AGENT SOLD Flow
                const { insertPolicy } = await import('../repositories/policies.repo');
                const { insertHydratedCommission } = await import('../repositories/commissions.repo');
                const { calculateCompensation, calculateAgeFromDob } = await import('./compensation.engine');

                // Gather Compensation manually inline
                const { rows: agentRows } = await client.query(`SELECT contract_level, role FROM users WHERE id = $1`, [appRecord.agent_id]);
                const agentContractLevel = agentRows[0]?.contract_level ? Number(agentRows[0].contract_level) : 100;
                const agentRole: string = agentRows[0]?.role ?? 'AGENT';
                let clientAge = null;
                if (encryptedDob) {
                    try { clientAge = calculateAgeFromDob(decryptString(encryptedDob)); } catch {}
                }
                
                const policyEffectiveDate = payload.policy?.effective_date ? new Date(payload.policy.effective_date) : undefined;
                const encPolicyNum = payload.policy?.policy_number ? encryptString(payload.policy.policy_number) : 'UNASSIGNED';

                policyRecord = await insertPolicy(client, {
                    application_id: appRecord.id,
                    agent_id: appRecord.agent_id,
                    client_id: appRecord.client_id,
                    carrier_id: appRecord.carrier_id,
                    issued_product_variant: appRecord.product_variant || 'STANDARD',
                    product_type: appRecord.product_type,
                    encrypted_policy_number: encPolicyNum,
                    status: 'PENDING_OPS_VERIFICATION',
                    effective_date: policyEffectiveDate?.toISOString(),
                    placed_date: payload.policy?.placed_date,
                    face_amount: appRecord.face_amount ? Number(appRecord.face_amount) : null,
                    monthly_premium: Number(appRecord.monthly_premium),
                    annual_premium: Number(appRecord.annual_premium)
                });

                const compInput = {
                    carrier_id: appRecord.carrier_id,
                    product_type: appRecord.product_type,
                    annual_premium: Number(appRecord.annual_premium),
                    agent_id: appRecord.agent_id,
                    organization_id: user.organization_id || null,
                    agent_contract_level: agentContractLevel,
                    agent_role: agentRole,
                    client_age: clientAge,
                    term_years: appRecord.term_years ? Number(appRecord.term_years) : null,
                    product_variant: appRecord.product_variant || null,
                    business_date: policyEffectiveDate || new Date(appRecord.submission_date || new Date())
                };
                
                const compResult = await calculateCompensation(client, compInput);
                const { comp_status: rawCompStatus, ...compRest } = compResult;
                const finalCompStatus = rawCompStatus === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW' : 'CALCULATED';

                const commission = await insertHydratedCommission(client, {
                    policy_id: policyRecord.id,
                    agent_id: appRecord.agent_id,
                    estimated_annual_premium: Number(appRecord.annual_premium),
                    ...compRest,
                    comp_status: finalCompStatus as any
                });

                await writeAuditLog(client, user.id, 'UI_AGENT_SOLD_POLICY_CREATED', 'POLICY', policyRecord.id, null, { ...policyRecord, encrypted_policy_number: !!encPolicyNum }, 'UI_AGENT');
                await writeAuditLog(client, user.id, 'COMMISSION_ESTIMATED_FOR_REVIEW', 'COMMISSION', commission.id, null, { comp_status: finalCompStatus, ...compRest }, 'SYSTEM_AUTOMATION');
                await writeActivity(client, user.id, 'POLICY', policyRecord.id, 'PENDING_OPS_VERIFICATION', `Agent logged sold deal. Pending operational verification natively.`);
        }

        return { client: clientRecord, application: appRecord, policy: policyRecord };
    });
}

import { LogSoldPolicyInput } from '../validators/deals';
import { getClientById } from '../repositories/clients.repo';

export async function agentLogSoldPolicyService(user: AppUser, payload: LogSoldPolicyInput) {
    if (!payload.policy?.policy_number?.trim() || !payload.policy?.effective_date?.trim() || isNaN(Date.parse(payload.policy.effective_date))) {
        throw new ApiErrorResponse('Policy Number and valid Effective Date strictly required for SOLD intake natively.', AppErrorCodes.VALIDATION_ERROR, 400);
    }
    if (!payload.application?.previous_carrier_id) {
        throw new ApiErrorResponse('Previous Carrier strictly required natively.', AppErrorCodes.VALIDATION_ERROR, 400);
    }

    return await withDbSessionContext(user, async (client) => {

        const carrierCheck = await client.query(`SELECT id, classification FROM carriers WHERE id IN ($1, $2)`, [payload.application.carrier_id, payload.application.previous_carrier_id]);
        const writingCarrier = carrierCheck.rows.find(r => r.id === payload.application.carrier_id);
        if (!writingCarrier || writingCarrier.classification !== 'agency_writing') {
            throw new ApiErrorResponse('Writing Carrier must be an Agency Writing carrier natively.', AppErrorCodes.VALIDATION_ERROR, 400);
        }
        const prevCarrier = carrierCheck.rows.find(r => r.id === payload.application.previous_carrier_id);
        if (!prevCarrier || prevCarrier.classification !== 'intercept_target') {
            throw new ApiErrorResponse('Previous Carrier must be an Intercept Target carrier natively.', AppErrorCodes.VALIDATION_ERROR, 400);
        }

        const clientRecord = await getClientById(client, payload.client_id);
        if (!clientRecord) throw new ApiErrorResponse('Client not found.', AppErrorCodes.NOT_FOUND, 404);

        if (clientRecord.assigned_agent_id !== user.id && !['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
             throw new ApiErrorResponse('Cannot log policies for clients you do not own.', AppErrorCodes.FORBIDDEN, 403);
        }

        const annualPremium = payload.application.monthly_premium * 12;
        const existingAnnualPremium = payload.application.existing_monthly_premium ? payload.application.existing_monthly_premium * 12 : undefined;
        
        const appRecord = await insertApplication(client, { 
            ...payload.application, 
            client_id: clientRecord.id,
            assigned_agent_id: clientRecord.assigned_agent_id || user.id,
            annual_premium: annualPremium,
            existing_annual_premium: existingAnnualPremium,
            is_eligible_for_ranking: payload.application.payment_timing === 'PAID_TODAY',
            submission_date: new Date().toISOString()
        });

        const isSold = true; // explicitly forced true logically because this function IS exclusively Log Sold natively based on top-level guard block.

        if (isSold) {
            appRecord.status = 'APPROVED';
            await client.query(`UPDATE applications SET status = 'APPROVED' WHERE id = $1`, [appRecord.id]);
        }

        await writeAuditLog(client, user.id, 'APPLICATION_CREATED', 'APPLICATION', appRecord.id, null, appRecord, 'UI_AGENT');
        await writeActivity(client, user.id, 'CLIENT', clientRecord.id, 'DEAL_ATTACHED', `New ${appRecord.product_type} deal explicitly logged manually.`);

        let policyRecord = null;
        if (isSold) {
            const { insertPolicy } = await import('../repositories/policies.repo');
            const { insertHydratedCommission } = await import('../repositories/commissions.repo');
            const { calculateCompensation, calculateAgeFromDob } = await import('./compensation.engine');

            const { rows: agentRows } = await client.query(`SELECT contract_level, role FROM users WHERE id = $1`, [appRecord.agent_id]);
            const agentContractLevel = agentRows[0]?.contract_level ? Number(agentRows[0].contract_level) : 100;
            const agentRole: string = agentRows[0]?.role ?? 'AGENT';
            
            let clientAge = null;
            if ((clientRecord as any).encrypted_dob) {
                try { clientAge = calculateAgeFromDob(decryptString((clientRecord as any).encrypted_dob)); } catch {}
            }
            
            const policyEffectiveDate = payload.policy?.effective_date ? new Date(payload.policy.effective_date) : undefined;
            const encPolicyNum = payload.policy?.policy_number ? encryptString(payload.policy.policy_number) : 'UNASSIGNED';

            policyRecord = await insertPolicy(client, {
                application_id: appRecord.id,
                agent_id: appRecord.agent_id,
                client_id: appRecord.client_id,
                carrier_id: appRecord.carrier_id,
                issued_product_variant: appRecord.product_variant || 'STANDARD',
                product_type: appRecord.product_type,
                encrypted_policy_number: encPolicyNum,
                status: 'PENDING_OPS_VERIFICATION',
                effective_date: policyEffectiveDate?.toISOString(),
                placed_date: payload.policy?.placed_date,
                face_amount: appRecord.face_amount ? Number(appRecord.face_amount) : null,
                monthly_premium: Number(appRecord.monthly_premium),
                annual_premium: Number(appRecord.annual_premium)
            });

            const compInput = {
                carrier_id: appRecord.carrier_id,
                product_type: appRecord.product_type,
                annual_premium: Number(appRecord.annual_premium),
                agent_id: appRecord.agent_id,
                organization_id: user.organization_id || null,
                agent_contract_level: agentContractLevel,
                agent_role: agentRole,
                client_age: clientAge,
                term_years: appRecord.term_years ? Number(appRecord.term_years) : null,
                product_variant: appRecord.product_variant || null,
                business_date: policyEffectiveDate || new Date(appRecord.submission_date || new Date())
            };
            
            const compResult = await calculateCompensation(client, compInput);
            const { comp_status: rawCompStatus, ...compRest } = compResult;
            const finalCompStatus = rawCompStatus === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW' : 'CALCULATED';

            const commission = await insertHydratedCommission(client, {
                policy_id: policyRecord.id,
                agent_id: appRecord.agent_id,
                estimated_annual_premium: Number(appRecord.annual_premium),
                ...compRest,
                comp_status: finalCompStatus as any
            });

            await writeAuditLog(client, user.id, 'UI_AGENT_SOLD_POLICY_CREATED', 'POLICY', policyRecord.id, null, { ...policyRecord, encrypted_policy_number: !!encPolicyNum }, 'UI_AGENT');
            await writeAuditLog(client, user.id, 'COMMISSION_ESTIMATED_FOR_REVIEW', 'COMMISSION', commission.id, null, { comp_status: finalCompStatus, ...compRest }, 'SYSTEM_AUTOMATION');
            await writeActivity(client, user.id, 'POLICY', policyRecord.id, 'PENDING_OPS_VERIFICATION', `Agent logged sold deal independently natively.`);
        }

        return { application: appRecord, policy: policyRecord };
    });
}
