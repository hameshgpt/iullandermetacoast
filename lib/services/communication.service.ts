import { pool } from '@/lib/db/pool';
import { PoolClient } from 'pg';

export interface CreateCommunicationInput {
    organization_id: string;
    created_by_user_id: string;
    assigned_user_id?: string;
    communication_type: 'CALL' | 'EMAIL' | 'SMS' | 'NOTE' | 'INTERNAL_UPDATE';
    direction: 'OUTBOUND' | 'INBOUND' | 'INTERNAL';
    subject?: string;
    body?: string;
    summary?: string;
    outcome?: string;
    status: 'DRAFT' | 'LOGGED' | 'SENT' | 'FAILED' | 'COMPLETED';
    occurred_at?: Date;
    metadata?: any;
    links?: { type: string; id: string }[];
}

export class CommunicationService {
    static async logCommunication(input: CreateCommunicationInput, injectedClient?: PoolClient) {
        const client = injectedClient || await pool.connect();
        try {
            if (!injectedClient) await client.query('BEGIN');

            const commRes = await client.query(`
                INSERT INTO communications (
                    organization_id, created_by_user_id, assigned_user_id,
                    communication_type, direction, subject, body, summary,
                    outcome, status, occurred_at, metadata
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, NOW()), $12
                ) RETURNING *
            `, [
                input.organization_id, input.created_by_user_id, input.assigned_user_id || null,
                input.communication_type, input.direction, input.subject || null,
                input.body || null, input.summary || null, input.outcome || null,
                input.status, input.occurred_at || null, input.metadata ? JSON.stringify(input.metadata) : null
            ]);

            const communication = commRes.rows[0];

            // Handle linking
            const finalLinks = [...(input.links || [])];
            
            // Convenience auto-link rule: If from APPLICATION or POLICY, look up the client and auto-link it.
            const hasAppOrPolicy = finalLinks.some(l => l.type === 'APPLICATION' || l.type === 'POLICY');
            if (hasAppOrPolicy) {
                // Find unambiguous client relation
                for (const link of finalLinks) {
                    if (link.type === 'APPLICATION') {
                        const { rows } = await client.query(`SELECT client_id FROM applications WHERE id = $1 AND organization_id = $2`, [link.id, input.organization_id]);
                        if (rows.length > 0 && rows[0].client_id) {
                            if (!finalLinks.some(fl => fl.type === 'CLIENT' && fl.id === rows[0].client_id)) {
                                finalLinks.push({ type: 'CLIENT', id: rows[0].client_id });
                            }
                        }
                    } else if (link.type === 'POLICY') {
                        // Assuming policy has a client_id natively or through application
                        const { rows } = await client.query(`SELECT a.client_id FROM policies p JOIN applications a ON p.application_id = a.id WHERE p.id = $1 AND p.organization_id = $2`, [link.id, input.organization_id]);
                        if (rows.length > 0 && rows[0].client_id) {
                            if (!finalLinks.some(fl => fl.type === 'CLIENT' && fl.id === rows[0].client_id)) {
                                finalLinks.push({ type: 'CLIENT', id: rows[0].client_id });
                            }
                        }
                    }
                }
            }

            for (const link of finalLinks) {
                await client.query(`
                    INSERT INTO communication_links (communication_id, linked_entity_type, linked_entity_id)
                    VALUES ($1, $2, $3)
                    ON CONFLICT (communication_id, linked_entity_type, linked_entity_id) DO NOTHING
                `, [communication.id, link.type, link.id]);
            }

            if (!injectedClient) await client.query('COMMIT');
        
            // Post-commit automation hook
            if (!injectedClient) {
                // PHASE 21.1 Constraint: Prevent machine-generated drafts from recursively spawning automation
                const isMachineDraft = communication.status === 'DRAFT' && communication.metadata?.machine_generated === true;
                if (!isMachineDraft) {
                    import('./automation.service').then(({ evaluateAndExecuteTrigger }) => {
                        evaluateAndExecuteTrigger({
                            trigger_type: 'COMMUNICATION_LOGGED',
                            entity_type: 'COMMUNICATION',
                            entity_id: communication.id,
                            organization_id: input.organization_id,
                            actor_id: input.created_by_user_id,
                            current_state: communication
                        }).catch(e => console.error('Communication Automation Hook Failed:', e));
                    });
                }
            }

            return communication;
        } catch (error) {
            if (!injectedClient) await client.query('ROLLBACK');
            throw error;
        } finally {
            if (!injectedClient) client.release();
        }
    }

    static renderTemplate(bodyTemplate: string, variables: Record<string, string>) {
        let rendered = bodyTemplate;
        for (const [key, value] of Object.entries(variables)) {
            // Simple replaceAll for {{key}}
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            rendered = rendered.replace(regex, value || '');
        }
        return rendered;
    }

    static async getCommunicationsByEntity(orgId: string | null, entityType: string, entityId: string, limit = 50, offset = 0) {
        // orgId null means ADMIN global query
        const query = `
            SELECT c.*, 
                   u.first_name || ' ' || u.last_name as created_by_name
            FROM communications c
            JOIN communication_links cl ON cl.communication_id = c.id
            JOIN users u ON c.created_by_user_id = u.id
            WHERE cl.linked_entity_type = $1 
            AND cl.linked_entity_id = $2
            AND ($3::uuid IS NULL OR c.organization_id = $3::uuid)
            ORDER BY c.occurred_at DESC
            LIMIT $4 OFFSET $5
        `;
        const { rows } = await pool.query(query, [entityType, entityId, orgId, limit, offset]);
        
        // Fetch total count
        const countQuery = `
            SELECT COUNT(*) 
            FROM communications c
            JOIN communication_links cl ON cl.communication_id = c.id
            WHERE cl.linked_entity_type = $1 
            AND cl.linked_entity_id = $2
            AND ($3::uuid IS NULL OR c.organization_id = $3::uuid)
        `;
        const { rows: countRows } = await pool.query(countQuery, [entityType, entityId, orgId]);

        return {
            data: rows,
            totalCount: parseInt(countRows[0].count, 10)
        };
    }

    static async getTemplates(orgId: string | null) {
        const query = `
            SELECT * FROM communication_templates
            WHERE is_active = true
            AND (is_global = true OR ($1::uuid IS NOT NULL AND organization_id = $1::uuid))
            ORDER BY name ASC
        `;
        const { rows } = await pool.query(query, [orgId]);
        return rows;
    }
}
