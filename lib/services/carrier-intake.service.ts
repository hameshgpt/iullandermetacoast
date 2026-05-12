import { pool } from '../db/pool';
import { CommunicationService } from './communication.service';

export interface CarrierUpdateEventInput {
    organizationId: string;
    applicationId: string;
    policyId?: string;
    carrierName?: string;
    sourceType: 'PORTAL' | 'EMAIL' | 'PHONE' | 'PDF' | 'INTERNAL_NOTE' | 'OTHER';
    sourceReference?: string;
    normalizedEventType: 'STATUS_CHANGE' | 'REQUIREMENT_ADDED' | 'REQUIREMENT_RECEIVED' | 'REQUIREMENT_WAIVED' | 'POLICY_ISSUED' | 'POLICY_PLACED' | 'NOTE_ADDED' | 'OTHER';
    rawStatusText?: string;
    normalizedStatus?: 'SUBMITTED' | 'IN_UNDERWRITING' | 'PENDING_REQUIREMENT' | 'APPROVED' | 'ISSUED' | 'PLACED' | 'CLOSED';
    summary: string;
    details?: string;
    effectiveAt?: string;
}

export class CarrierIntakeService {
    static async createCarrierUpdateEvent(input: CarrierUpdateEventInput, userId: string) {
        const { rows } = await pool.query(`
            INSERT INTO carrier_update_events (
                organization_id, application_id, policy_id, carrier_name,
                source_type, source_reference, normalized_event_type, raw_status_text,
                normalized_status, summary, details, effective_at, entered_by_user_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            RETURNING *
        `, [
            input.organizationId, input.applicationId, input.policyId || null, input.carrierName || null,
            input.sourceType, input.sourceReference || null, input.normalizedEventType, input.rawStatusText || null,
            input.normalizedStatus || null, input.summary, input.details || null, input.effectiveAt || null, userId
        ]);

        const event = rows[0];

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'CARRIER_UPDATE_CREATED', 'CARRIER_UPDATE_EVENT', $2, $3)
        `, [userId, event.id, JSON.stringify({ summary: input.summary, type: input.normalizedEventType })]);

        return event;
    }

    static async getCarrierUpdateEventById(eventId: string) {
        const { rows } = await pool.query(`SELECT * FROM carrier_update_events WHERE id = $1`, [eventId]);
        return rows[0] || null;
    }

    static async listCarrierUpdateEvents(filters: { organizationId?: string, applicationId?: string, appliedState?: string, limit?: number }) {
        let query = `SELECT * FROM carrier_update_events WHERE 1=1`;
        const params: any[] = [];

        if (filters.organizationId) {
            params.push(filters.organizationId);
            query += ` AND organization_id = $${params.length}`;
        }
        if (filters.applicationId) {
            params.push(filters.applicationId);
            query += ` AND application_id = $${params.length}`;
        }
        if (filters.appliedState) {
            params.push(filters.appliedState);
            query += ` AND applied_state = $${params.length}`;
        }

        query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
        params.push(filters.limit || 50);

        const { rows } = await pool.query(query, params);
        return rows;
    }

    static async listCaseRequirements(applicationId: string) {
        const { rows } = await pool.query(`
            SELECT * FROM carrier_case_requirements 
            WHERE application_id = $1 
            ORDER BY created_at DESC
        `, [applicationId]);
        return rows;
    }

    static async applyCarrierUpdateEvent(eventId: string, userId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { rows: events } = await client.query(`SELECT * FROM carrier_update_events WHERE id = $1 FOR UPDATE`, [eventId]);
            if (events.length === 0) throw new Error('Event not found');
            const event = events[0];

            if (event.applied_state !== 'PENDING') {
                throw new Error(`Cannot apply event in state ${event.applied_state}`);
            }

            // 1. Mark Applied
            const { rows: updatedEvents } = await client.query(`
                UPDATE carrier_update_events
                SET applied_state = 'APPLIED', applied_at = NOW(), applied_by_user_id = $1
                WHERE id = $2 RETURNING *
            `, [userId, eventId]);

            const appliedEvent = updatedEvents[0];

            // 2. Action based on event type
            let requirementAction = null;
            if (appliedEvent.normalized_event_type === 'REQUIREMENT_ADDED') {
                const reqType = 'OTHER'; // Simplification, could be derived from details or added to payload
                const { rows: reqRows } = await client.query(`
                    INSERT INTO carrier_case_requirements (
                        organization_id, application_id, carrier_update_event_id,
                        requirement_type, title, description, status, requested_at, created_by_user_id
                    ) VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', NOW(), $7)
                    RETURNING id
                `, [appliedEvent.organization_id, appliedEvent.application_id, appliedEvent.id, reqType, appliedEvent.summary, appliedEvent.details, userId]);
                requirementAction = { action: 'CREATED', requirementId: reqRows[0].id };
            } 
            else if (['REQUIREMENT_RECEIVED', 'REQUIREMENT_WAIVED'].includes(appliedEvent.normalized_event_type)) {
                // If the user specified a specific requirement in metadata or details, we would resolve it.
                // For now, if we don't have explicit mapping, we resolve the oldest matching OPEN requirement, or all.
                // In a robust implementation, the UI passes a linked requirement ID. Let's check metadata.
                const linkedReqId = appliedEvent.metadata?.linkedRequirementId;
                if (linkedReqId) {
                    const newStatus = appliedEvent.normalized_event_type === 'REQUIREMENT_RECEIVED' ? 'RECEIVED' : 'WAIVED';
                    await client.query(`
                        UPDATE carrier_case_requirements 
                        SET status = $1, resolved_at = NOW(), updated_by_user_id = $2, updated_at = NOW()
                        WHERE id = $3 AND status = 'OPEN'
                    `, [newStatus, userId, linkedReqId]);
                    requirementAction = { action: 'RESOLVED', requirementId: linkedReqId, newStatus };
                }
            }

            // 3. Recompute Derived Case State
            await this.recomputeDerivedCarrierState(appliedEvent.application_id, client);

            // 4. Log Communication (Internal Note)
            await CommunicationService.logCommunication({
                organization_id: event.organization_id,
                created_by_user_id: userId,
                communication_type: 'INTERNAL_UPDATE',
                direction: 'INTERNAL',
                subject: `Carrier Update: ${event.normalized_event_type.replace(/_/g, ' ')}`,
                body: `Source: ${event.source_type}\n\nSummary: ${event.summary}\n\n${event.details || ''}`,
                status: 'COMPLETED',
                links: [{ type: 'APPLICATION', id: event.application_id }],
                metadata: { carrier_event_id: eventId, machine_generated: true }
            }, client);

            // 5. Audit
            await client.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                VALUES ($1, 'CARRIER_UPDATE_APPLIED', 'CARRIER_UPDATE_EVENT', $2, $3)
            `, [userId, eventId, JSON.stringify({ requirementAction })]);

            await client.query('COMMIT');
            return appliedEvent;
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    static async dismissCarrierUpdateEvent(eventId: string, userId: string, applyNote?: string) {
        const { rows } = await pool.query(`
            UPDATE carrier_update_events
            SET applied_state = 'DISMISSED', applied_at = NOW(), applied_by_user_id = $1, apply_note = $2
            WHERE id = $3 AND applied_state = 'PENDING'
            RETURNING *
        `, [userId, applyNote || null, eventId]);

        if (rows.length === 0) throw new Error('Event not found or not PENDING');

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'CARRIER_UPDATE_DISMISSED', 'CARRIER_UPDATE_EVENT', $2, $3)
        `, [userId, eventId, JSON.stringify({ note: applyNote })]);

        return rows[0];
    }

    static async updateRequirementStatus(reqId: string, status: string, userId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`
                UPDATE carrier_case_requirements
                SET status = $1, updated_by_user_id = $2, updated_at = NOW(),
                    resolved_at = CASE WHEN $1 IN ('RECEIVED', 'WAIVED', 'SATISFIED', 'CANCELLED') THEN NOW() ELSE resolved_at END
                WHERE id = $3
                RETURNING *
            `, [status, userId, reqId]);

            if (rows.length === 0) throw new Error('Requirement not found');

            await this.recomputeDerivedCarrierState(rows[0].application_id, client);

            await client.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                VALUES ($1, 'REQUIREMENT_STATUS_CHANGED', 'CARRIER_CASE_REQUIREMENT', $2, $3)
            `, [userId, reqId, JSON.stringify({ new_status: status })]);

            await client.query('COMMIT');
            return rows[0];
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    static async recomputeDerivedCarrierState(applicationId: string, client: any = pool) {
        // 1. Find the latest applied event for date/summary
        const { rows: latestEvents } = await client.query(`
            SELECT id, summary, normalized_status, created_at 
            FROM carrier_update_events 
            WHERE application_id = $1 AND applied_state = 'APPLIED'
            ORDER BY created_at DESC LIMIT 1
        `, [applicationId]);

        // 2. Find explicit normalized_status
        const { rows: statusEvents } = await client.query(`
            SELECT normalized_status 
            FROM carrier_update_events 
            WHERE application_id = $1 AND applied_state = 'APPLIED' AND normalized_status IS NOT NULL
            ORDER BY created_at DESC LIMIT 1
        `, [applicationId]);

        // 3. Count OPEN requirements
        const { rows: openReqs } = await client.query(`
            SELECT COUNT(*) as count 
            FROM carrier_case_requirements 
            WHERE application_id = $1 AND status = 'OPEN'
        `, [applicationId]);
        const needsAgentAction = parseInt(openReqs[0].count) > 0;

        const lastEvent = latestEvents[0] || null;
        const lastStatusEvent = statusEvents[0] || null;

        await client.query(`
            UPDATE applications
            SET 
                carrier_status_normalized = $1,
                last_carrier_update_at = $2,
                last_carrier_update_event_id = $3,
                last_carrier_summary = $4,
                needs_agent_action = $5
            WHERE id = $6
        `, [
            lastStatusEvent?.normalized_status || null,
            lastEvent?.created_at || null,
            lastEvent?.id || null,
            lastEvent?.summary || null,
            needsAgentAction,
            applicationId
        ]);
    }
}
