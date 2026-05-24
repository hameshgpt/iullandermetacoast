import { Pool } from 'pg';
import { pool } from '@/lib/db/pool';

export interface DialerCallLeg {
    call_type: string;
    name: string;
    time: string;
    duration: number;
    direction: string;
    answered: string;
    state: string;
    from: string;
    to: string;
    internal: string;
    external: string;
}

export interface IngestionPreviewResult {
    filename: string;
    raw_row_count: number;
    detected_columns: string[];
    date_min: string;
    date_max: string;
    estimated_sessions: number;
    unique_callers: number;
    qualified_calls: number;
    unmatched_carriers: number;
    unmatched_agents: number;
    duplicate_rows: number;
    validation_errors: string[];
    reconstructed_preview: any[];
}

export class DialerCallSessionReconstructionService {
    private static normalizePhone(phone: string | null | undefined): string {
        if (!phone) return '';
        const digits = phone.replace(/\D/g, '');
        if (digits.length === 10) return `1${digits}`;
        return digits;
    }

    private static normalizeDid(did: string | null | undefined): string {
        if (!did) return '';
        const normalized = this.normalizePhone(did);
        if (normalized.startsWith('1') && normalized.length === 11) return normalized;
        return normalized;
    }

    private static reconstructSessions(
        legs: DialerCallLeg[],
        dbCarriers: any[],
        dbInventory: any[],
        dbUsers: any[],
        dbAliases: any[],
        dbMemberships: any[],
        timeWindowMinutes: number = 10
    ): any[] {
        // 1. Identify all potential anchors
        const anchors = legs.filter(leg => {
            const isCallFlow = leg.name?.toLowerCase()?.startsWith('call flow');
            const isExternal = leg.internal?.toLowerCase() === 'no';
            const isInbound = leg.direction?.toLowerCase() === 'inbound' || leg.direction?.toLowerCase() === 'terminating' || leg.call_type?.toLowerCase()?.includes('inbound');
            return isCallFlow && isExternal && isInbound;
        });

        const timeWindowMs = timeWindowMinutes * 60 * 1000;
        const sessions: any[] = [];
        const uniqueCallersSet = new Set<string>();

        // Build anchors and find associated legs
        for (const A of anchors) {
            const A_start = new Date(A.time).getTime();
            const A_end = A_start + A.duration * 1000;
            const caller_phone = this.normalizePhone(A.from);
            const to_did = this.normalizeDid(A.to);

            // Find all matching legs for this anchor
            const sessionLegs = legs.filter(L => {
                const legPhone = this.normalizePhone(L.from);
                if (legPhone !== caller_phone) return false;

                const L_start = new Date(L.time).getTime();
                const L_end = L_start + L.duration * 1000;

                // Time window check
                if (Math.abs(L_start - A_start) > timeWindowMs) return false;

                // Nesting checks (start/end nested within anchor with a 5-sec buffer)
                if (L_start < A_start - 5000) return false;
                if (L_end > A_end + 5000) return false;

                return true;
            });

            // Ambiguity check: check if any of these legs belong to other anchors too
            let isAmbiguous = false;
            for (const otherA of anchors) {
                if (otherA === A) continue;
                const otherPhone = this.normalizePhone(otherA.from);
                if (otherPhone !== caller_phone) continue;

                const otherA_start = new Date(otherA.time).getTime();
                const otherA_end = otherA_start + otherA.duration * 1000;

                // If other call flow overlaps in time, mark as ambiguous
                if (otherA_start <= A_end + 5000 && A_start <= otherA_end + 5000) {
                    isAmbiguous = true;
                }
            }

            // Resolve Carrier
            let carrierId: string | null = null;
            let carrierName: string | null = null;
            let didLabel: string | null = null;

            const didMatch = dbInventory.find(i => i.did_number_normalized === to_did);
            if (didMatch) {
                didLabel = didMatch.label;
                carrierId = didMatch.carrier_id;

                if (!carrierId && didLabel) {
                    const parts = didLabel.split(' - ');
                    if (parts.length >= 2) {
                        const extractedName = parts[1].trim().toLowerCase();
                        const c = dbCarriers.find(cr => 
                            cr.name.toLowerCase() === extractedName || 
                            (cr.aliases && cr.aliases.some((a: string) => a.toLowerCase() === extractedName))
                        );
                        if (c) {
                            carrierId = c.id;
                            carrierName = c.name;
                        }
                    }
                }

                if (carrierId) {
                    const c = dbCarriers.find(cr => cr.id === carrierId);
                    carrierName = c ? c.name : (carrierName || 'Unknown');
                }
            }

            if (!carrierId) {
                const flowNameClean = A.name.replace(/^call flow\s*/i, '').trim().toLowerCase();
                const aliasMatch = dbCarriers.find(c => {
                    const cName = c.name?.toLowerCase()?.replace(/[^a-z0-9]/g, '') || '';
                    const flowName = flowNameClean.replace(/[^a-z0-9]/g, '');
                    
                    // Filter out null/undefined/empty string aliases to prevent false-positives
                    const validAliases = (c.aliases || []).filter((a: any) => typeof a === 'string' && a.trim() !== '');
                    
                    return cName.includes(flowName) || flowName.includes(cName) || 
                           (validAliases.length > 0 && validAliases.some((a: string) => {
                               const aName = a?.toLowerCase()?.replace(/[^a-z0-9]/g, '') || '';
                               return aName.includes(flowName) || flowName.includes(aName);
                           }));
                });

                if (aliasMatch) {
                    carrierId = aliasMatch.id;
                    carrierName = aliasMatch.name;
                }
            }


            const agentLegs = sessionLegs.filter(L => {
                const isInternalAgent = L.internal?.toLowerCase() === 'yes';
                const isCallFlowLeg = L.name?.toLowerCase()?.startsWith('call flow');
                const isCarrierLeg = dbCarriers.some(c => c.name && c.name.toLowerCase() === L.name?.toLowerCase());
                return isInternalAgent && L.name && !isCallFlowLeg && !isCarrierLeg;
            });

            let matchedAgentName = '';
            let agentId: string | null = null;
            let orgId: string | null = null;
            let managerId: string | null = null;
            let membershipRole: string | null = null;
            let confidence = 'HIGH';
            let needsReview = isAmbiguous || !carrierId;
            let answered = false;
            let durationSeconds = A.duration;

            if (agentLegs.length > 0) {
                // Multi-agent leg resolution: Prioritize answered legs with positive duration
                const answeredLegs = agentLegs.filter(L => L.answered?.toLowerCase() === 'yes' && L.duration > 0);
                let selectedLeg = agentLegs[0];
                if (answeredLegs.length > 0) {
                    selectedLeg = answeredLegs.reduce((max, curr) => curr.duration > max.duration ? curr : max, answeredLegs[0]);
                }
                
                matchedAgentName = selectedLeg.name;
                answered = selectedLeg.answered?.toLowerCase() === 'yes' && selectedLeg.duration > 0;
                durationSeconds = Math.max(...sessionLegs.map(l => l.duration));

                // Match CRM user
                const userClean = matchedAgentName.trim().toLowerCase();
                const directUser = dbUsers.find(u => 
                    `${u.first_name} ${u.last_name}`.toLowerCase() === userClean ||
                    u.first_name.toLowerCase() === userClean
                );

                const aliasUser = dbAliases.find(a => a.alias_name.toLowerCase() === userClean);
                const resolvedUserId = directUser?.id || aliasUser?.user_id || null;

                if (resolvedUserId) {
                    agentId = resolvedUserId;

                    // Strict Cardinality resolution - exactly 1 active primary membership
                    const memberships = dbMemberships.filter(m => m.user_id === resolvedUserId);
                    if (memberships.length === 1) {
                        orgId = memberships[0].organization_id;
                        managerId = memberships[0].reports_to_user_id;
                        membershipRole = memberships[0].membership_role;
                    } else {
                        // 0 or >1 active primary memberships flags Needs Review!
                        orgId = null;
                        needsReview = true;
                        confidence = 'MEDIUM';
                    }
                } else {
                    needsReview = true;
                    confidence = 'LOW';
                }
            } else {
                needsReview = true;
                confidence = 'LOW';
            }

            // Deduplication
            const repeatKey = `${caller_phone}_${carrierId}`;
            const isRepeat = uniqueCallersSet.has(repeatKey);
            uniqueCallersSet.add(repeatKey);
            const isUnique = !isRepeat;

            // Qualified criteria
            const isQualified = answered && isUnique && durationSeconds >= 60 && !needsReview;

            sessions.push({
                anchor: A,
                caller_phone,
                did: to_did,
                did_label: didLabel,
                carrier_id: carrierId,
                carrier_name: carrierName || 'Unmatched Carrier',
                call_start_time: new Date(A.time).toISOString(),
                call_end_time: new Date(A_end).toISOString(),
                call_date: new Date(A.time).toISOString().split('T')[0],
                session_key: `${caller_phone}_${A.time}`,
                legs: sessionLegs,
                agent_name: matchedAgentName || 'Unmatched Agent',
                agent_id: agentId,
                organization_id: orgId,
                manager_id: managerId,
                membership_role: membershipRole,
                answered,
                duration_seconds: durationSeconds,
                is_unique_caller: isUnique,
                is_repeat_call: isRepeat,
                is_qualified_call: isQualified,
                needs_review: needsReview,
                confidence
            });
        }

        return sessions;
    }

    public static async generatePreview(
        filename: string,
        legs: DialerCallLeg[]
    ): Promise<IngestionPreviewResult> {
        const client = await pool.connect();
        try {
            const result: IngestionPreviewResult = {
                filename,
                raw_row_count: legs.length,
                detected_columns: ['Call Type', 'Name', 'Time', 'Duration', 'Direction', 'Answered', 'State', 'From', 'To', 'Internal', 'External'],
                date_min: '',
                date_max: '',
                estimated_sessions: 0,
                unique_callers: 0,
                qualified_calls: 0,
                unmatched_carriers: 0,
                unmatched_agents: 0,
                duplicate_rows: 0,
                validation_errors: [],
                reconstructed_preview: []
            };

            if (legs.length === 0) return result;

            // 1. Parse dates
            const times = legs.map(l => new Date(l.time).getTime()).filter(t => !isNaN(t));
            if (times.length > 0) {
                result.date_min = new Date(Math.min(...times)).toISOString();
                result.date_max = new Date(Math.max(...times)).toISOString();
            }

            // 2. Query carriers, inventory, users, aliases, memberships
            const { rows: dbCarriers } = await client.query(`
                SELECT c.id, c.name, COALESCE(array_agg(ca.alias), '{}') as aliases
                FROM carriers c
                LEFT JOIN paid_media_carrier_aliases ca ON c.id = ca.carrier_id AND ca.is_active = true
                GROUP BY c.id, c.name
            `);

            const { rows: dbInventory } = await client.query(`
                SELECT did_number_normalized, carrier_id, did_label as label 
                FROM carrier_did_inventory 
                WHERE is_active = true
            `);

            const { rows: dbUsers } = await client.query(`
                SELECT id, first_name, last_name, email 
                FROM users 
                WHERE email NOT LIKE '%deleted_%'
            `);

            const { rows: dbAliases } = await client.query(`
                SELECT user_id, organization_id, alias_name 
                FROM agent_dialer_aliases 
                WHERE is_active = true
            `);

            const { rows: dbMemberships } = await client.query(`
                SELECT user_id, organization_id, reports_to_user_id, membership_role 
                FROM organization_memberships 
                WHERE is_active = true AND is_primary = true
            `);

            // 3. Reconstruct Sessions
            const sessions = this.reconstructSessions(legs, dbCarriers, dbInventory, dbUsers, dbAliases, dbMemberships);

            result.estimated_sessions = sessions.length;

            const unmatchedCarriersSet = new Set<string>();
            const unmatchedAgentsSet = new Set<string>();
            const uniqueCallersSet = new Set<string>();

            sessions.forEach(s => {
                if (!s.carrier_id) unmatchedCarriersSet.add(s.did || s.anchor.name);
                if (s.needs_review && s.agent_name && s.agent_name !== 'Unmatched Agent') unmatchedAgentsSet.add(s.agent_name);
                uniqueCallersSet.add(s.caller_phone);
                if (s.is_qualified_call) result.qualified_calls++;
            });

            result.unique_callers = uniqueCallersSet.size;
            result.unmatched_carriers = unmatchedCarriersSet.size;
            result.unmatched_agents = unmatchedAgentsSet.size;

            result.reconstructed_preview = sessions.slice(0, 15).map(s => ({
                caller_phone: s.caller_phone,
                did: s.did,
                carrier: s.carrier_name,
                call_time: s.call_start_time,
                duration: s.duration_seconds,
                answered_status: s.answered ? 'Answered' : 'Missed',
                agent_name: s.agent_name,
                organization_id: s.organization_id,
                is_unique: s.is_unique_caller,
                is_qualified: s.is_qualified_call,
                confidence: s.confidence,
                needs_review: s.needs_review
            }));

            return result;
        } finally {
            client.release();
        }
    }

    public static async commitImport(
        uploadedByUserId: string,
        filename: string,
        sourceSystem: string,
        legs: DialerCallLeg[]
    ): Promise<{ batchId: string; factCount: number; rowCount: number }> {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const times = legs.map(l => new Date(l.time).getTime()).filter(t => !isNaN(t));
            const minTime = times.length > 0 ? new Date(Math.min(...times)).toISOString() : new Date().toISOString();
            const maxTime = times.length > 0 ? new Date(Math.max(...times)).toISOString() : new Date().toISOString();

            // 1. Save import batch
            const batchRes = await client.query(`
                INSERT INTO call_import_batches (
                    source_system, uploaded_by_user_id, original_filename,
                    row_count, valid_row_count, invalid_row_count, duplicate_row_count,
                    date_min, date_max, status
                ) VALUES ($1, $2, $3, $4, $5, 0, 0, $6, $7, 'COMMITTED')
                RETURNING id
            `, [sourceSystem, uploadedByUserId, filename, legs.length, legs.length, minTime, maxTime]);

            const batchId = batchRes.rows[0].id;

            // 2. Insert raw rows for audit
            console.log(`Ingesting ${legs.length} legs into call_import_rows...`);
            for (const leg of legs) {
                await client.query(`
                    INSERT INTO call_import_rows (
                        import_batch_id, raw_row_json, call_type, name, time, duration_seconds,
                        direction, answered, state, from_phone_raw, from_phone_normalized,
                        to_raw, to_normalized, internal, external, validation_status
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'VALID')
                `, [
                    batchId, JSON.stringify(leg), leg.call_type, leg.name, leg.time, leg.duration,
                    leg.direction, leg.answered, leg.state, leg.from, this.normalizePhone(leg.from),
                    leg.to, this.normalizeDid(leg.to), leg.internal, leg.external
                ]);
            }

            // 3. Resolve master schemas
            const { rows: dbCarriers } = await client.query(`
                SELECT c.id, c.name, COALESCE(array_agg(ca.alias), '{}') as aliases
                FROM carriers c
                LEFT JOIN paid_media_carrier_aliases ca ON c.id = ca.carrier_id AND ca.is_active = true
                GROUP BY c.id, c.name
            `);

            const { rows: dbInventory } = await client.query(`
                SELECT did_number_normalized, carrier_id, did_label as label 
                FROM carrier_did_inventory 
                WHERE is_active = true
            `);

            const { rows: dbUsers } = await client.query(`
                SELECT id, first_name, last_name, email 
                FROM users 
                WHERE email NOT LIKE '%deleted_%'
            `);

            const { rows: dbAliases } = await client.query(`
                SELECT user_id, organization_id, alias_name 
                FROM agent_dialer_aliases 
                WHERE is_active = true
            `);

            const { rows: dbMemberships } = await client.query(`
                SELECT user_id, organization_id, reports_to_user_id, membership_role 
                FROM organization_memberships 
                WHERE is_active = true AND is_primary = true
            `);

            // 4. Reconstruct sessions and map to call facts
            const sessions = this.reconstructSessions(legs, dbCarriers, dbInventory, dbUsers, dbAliases, dbMemberships);

            console.log(`Compiling ${sessions.length} call sessions...`);
            for (const s of sessions) {
                await client.query(`
                    INSERT INTO call_facts (
                        source_system, import_batch_id, call_session_key, call_date,
                        call_start_time, call_end_time, from_phone_normalized, to_did_normalized,
                        did_label, carrier_id, carrier_name, queue_name, call_flow_name,
                        agent_id, agent_name_raw, agent_match_method, organization_id, manager_id,
                        duration_seconds, answered, missed, abandoned, is_unique_caller,
                        is_repeat_call, is_qualified_call, qualification_threshold_seconds, needs_review, confidence
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, 60, $26, $27)
                `, [
                    sourceSystem, batchId, s.session_key, s.call_date, s.call_start_time, s.call_end_time, s.caller_phone, s.did,
                    s.did_label, s.carrier_id, s.carrier_name, s.anchor.name, s.anchor.name,
                    s.agent_id, s.agent_name, s.agent_id ? 'DIRECT_NAME' : 'UNMATCHED', s.organization_id, s.manager_id,
                    s.duration_seconds, s.answered, !s.answered, false, s.is_unique_caller, s.is_repeat_call, s.is_qualified_call, s.needs_review, s.confidence
                ]);
            }

            // 5. Execute Proportional Spend Allocation
            console.log("Running proportional spend allocation engine...");
            
            // Query all distinct carrier/date pairs from call_facts in this batch
            const { rows: dailyGroups } = await client.query(`
                SELECT DISTINCT carrier_id, call_date::text as call_date 
                FROM call_facts 
                WHERE import_batch_id = $1 AND carrier_id IS NOT NULL
            `, [batchId]);

            for (const dg of dailyGroups) {
                const cId = dg.carrier_id;
                const sDate = dg.call_date;

                // Sum all active spend allocated on DIRECT_MATCH to the corporate Org for this carrier + date
                const spendRes = await client.query(`
                    SELECT COALESCE(SUM(sa.allocated_amount), 0)::float as spend 
                    FROM spend_allocations sa
                    JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                    JOIN paid_media_campaign_mappings pcm ON 
                      (
                        (sr.source_campaign_id = pcm.campaign_id AND pcm.campaign_id IS NOT NULL AND pcm.campaign_id != 'UNSPECIFIED')
                        OR (sr.campaign_name = pcm.campaign_name AND pcm.campaign_name IS NOT NULL)
                      )
                    WHERE pcm.carrier_id = $1 
                      AND sr.spend_date = $2 
                      AND sa.allocation_basis = 'DIRECT_MATCH'
                      AND pcm.status = 'ACTIVE'
                `, [cId, sDate]);

                const dailySpend = spendRes.rows[0].spend;
                if (dailySpend <= 0) continue;

                // Count qualified unique call facts in this daily group
                const qCallsRes = await client.query(`
                    SELECT id, agent_id, organization_id, paid_media_campaign_mapping_id
                    FROM (
                        SELECT cf.id, cf.agent_id, cf.organization_id,
                               (SELECT id FROM paid_media_campaign_mappings pmcm 
                                WHERE pmcm.carrier_id = cf.carrier_id AND pmcm.status = 'ACTIVE' LIMIT 1) as paid_media_campaign_mapping_id
                        FROM call_facts cf
                        WHERE cf.import_batch_id = $1 AND cf.carrier_id = $2 AND cf.call_date = $3
                          AND cf.is_qualified_call = true AND cf.needs_review = false
                    ) sub
                `, [batchId, cId, sDate]);

                const totalQualified = qCallsRes.rows.length;

                if (totalQualified > 0) {
                    const costPerCall = dailySpend / totalQualified;
                    console.log(`Allocating daily spend of $${dailySpend} for carrier ${cId} on ${sDate} across ${totalQualified} qualified calls (Cost/Call: $${costPerCall.toFixed(2)})`);

                    for (const call of qCallsRes.rows) {
                        const targetOrgId = call.organization_id || "11111111-1111-1111-1111-111111111111";

                        await client.query(`
                            INSERT INTO call_spend_allocations (
                                call_fact_id, spend_date, carrier_id,
                                paid_media_campaign_mapping_id, agent_id,
                                organization_id, allocated_spend, allocation_basis
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'CALL_SHARE')
                        `, [
                            call.id, sDate, cId, call.paid_media_campaign_mapping_id,
                            call.agent_id, targetOrgId, costPerCall
                        ]);
                    }
                } else {
                    // Safety guard: zero qualified calls, divide-by-zero protection!
                    // Place this spend into "Unallocated to Calls / Needs Review"
                    console.log(`Divide-by-zero Safety: Daily spend of $${dailySpend} on ${sDate} has 0 qualified calls. Placing into Needs Review.`);
                    
                    const mappingRes = await client.query(`
                        SELECT id FROM paid_media_campaign_mappings 
                        WHERE carrier_id = $1 AND status = 'ACTIVE' 
                        LIMIT 1
                    `, [cId]);
                    const campaignMappingId = mappingRes.rows[0]?.id || null;

                    // Generate a dynamically unique UUID for the review placeholder fact
                    const reviewFactId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                        const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
                        return v.toString(16);
                    });

                    // Insert a review placeholder fact first
                    await client.query(`
                        INSERT INTO call_facts (
                            id, source_system, import_batch_id, call_session_key, call_date,
                            call_start_time, call_end_time, from_phone_normalized, to_did_normalized,
                            duration_seconds, needs_review, call_status
                        ) VALUES (
                            $1, 'SYSTEM', $2, $3, $4,
                            $5, $5, '0000000000', '0000000000', 0, true, 'NEEDS_REVIEW'
                        ) ON CONFLICT (call_session_key) DO NOTHING
                    `, [reviewFactId, batchId, `spend_review_${cId}_${sDate}`, sDate, `${sDate}T00:00:00Z`]);

                    // Retrieve the actual fact ID in case of ON CONFLICT DO NOTHING
                    const factIdRes = await client.query(`
                        SELECT id FROM call_facts WHERE call_session_key = $1
                    `, [`spend_review_${cId}_${sDate}`]);
                    const finalFactId = factIdRes.rows[0]?.id || reviewFactId;

                    await client.query(`
                        INSERT INTO call_spend_allocations (
                            call_fact_id, spend_date, carrier_id,
                            paid_media_campaign_mapping_id, agent_id,
                            organization_id, allocated_spend, allocation_basis
                        ) VALUES ($1, $2, $3, $4, NULL, '11111111-1111-1111-1111-111111111111', $5, 'UNALLOCATED_NO_CALLS')
                    `, [finalFactId, sDate, cId, campaignMappingId, dailySpend]);
                }
            }

            await client.query('COMMIT');
            return { batchId, factCount: sessions.length, rowCount: legs.length };
        } catch (error) {
            if (client) await client.query('ROLLBACK');
            console.error("Ingestion commit failed:", error);
            throw error;
        } finally {
            client.release();
        }
    }

    public static async rollbackImport(batchId: string): Promise<void> {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            // ON DELETE CASCADE takes care of call_import_rows, call_facts, call_spend_allocations!
            await client.query('DELETE FROM call_import_batches WHERE id = $1', [batchId]);
            await client.query('COMMIT');
        } catch (error) {
            if (client) await client.query('ROLLBACK');
            console.error("Rollback failed:", error);
            throw error;
        } finally {
            client.release();
        }
    }
}
