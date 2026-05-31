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
    google_ads_sessions_count?: number;
    internal_non_paid_sessions_count?: number;
    unclassified_review_sessions_count?: number;
    excluded_from_cpa_count?: number;
    eligible_for_agent_cpa_count?: number;
    unclassified_sources_list?: any[];
}

export class DialerCallSessionReconstructionService {

    // ── Name Classification Constants ────────────────────────────────────
    private static QUEUE_NAMES = new Set(['mcf', 'q pacific life', 'new business 3min buffer']);
    private static SYSTEM_NAMES = new Set(['voice portal', 'service']);
    private static NEXTIVA_SYSTEM_PATTERN = /^SR\^TeamNode/;

    /** Normalize a name for fuzzy carrier matching: lowercase + strip non-alphanumeric */
    private static normalizeName(name: string): string {
        return name.toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    /**
     * Classify a Nextiva Name field into a functional category.
     * Used to separate agent legs from call-flow/queue/carrier/system legs.
     */
    static classifyLegName(name: string | null | undefined, dbCarriers: any[]): 'CALL_FLOW' | 'QUEUE_OR_RING_GROUP' | 'CARRIER_LINE' | 'SYSTEM' | 'NEXTIVA_INTERNAL_SYSTEM' | 'AGENT' | 'EMPTY' {
        if (!name || name.trim() === '') return 'EMPTY';
        const lower = name.toLowerCase().trim();
        if (lower.startsWith('call flow')) return 'CALL_FLOW';
        if (this.QUEUE_NAMES.has(lower)) return 'QUEUE_OR_RING_GROUP';
        if (this.SYSTEM_NAMES.has(lower)) return 'SYSTEM';
        if (this.NEXTIVA_SYSTEM_PATTERN.test(name)) return 'NEXTIVA_INTERNAL_SYSTEM';
        // Check if the name matches a known carrier using normalized comparison
        // This handles mismatches like "American General AIG" vs "American General / AIG"
        const normalizedInput = this.normalizeName(name);
        const isCarrier = dbCarriers.some(c => {
            const cName = c.name?.toLowerCase() || '';
            // Exact match
            if (cName === lower) return true;
            // Normalized match (strip punctuation/spaces)
            if (this.normalizeName(c.name || '') === normalizedInput) return true;
            // Alias exact match
            const validAliases = (c.aliases || []).filter((a: any) => typeof a === 'string' && a.trim() !== '');
            if (validAliases.some((a: string) => a.toLowerCase() === lower)) return true;
            // Alias normalized match
            if (validAliases.some((a: string) => this.normalizeName(a) === normalizedInput)) return true;
            return false;
        });
        if (isCarrier) return 'CARRIER_LINE';
        return 'AGENT';
    }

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

    public static reconstructSessions(
        legs: DialerCallLeg[],
        dbCarriers: any[],
        dbInventory: any[],
        dbUsers: any[],
        dbAliases: any[],
        dbMemberships: any[],
        dbRegistry: any[] = [],
        timeWindowMinutes: number = 10
    ): any[] {
        const t0 = Date.now();

        // ── Phase 1: Pre-compute lookup indexes (O(n) setup) ─────────────

        // 1a. Build carrier lookup maps for O(1) name classification
        const carrierNameMap = new Map<string, any>();    // lowercase name → carrier
        const carrierNormMap = new Map<string, any>();    // normalized name → carrier
        const carrierAliasMap = new Map<string, any>();   // lowercase alias → carrier
        const carrierIdMap = new Map<string, any>();      // id → carrier
        for (const c of dbCarriers) {
            const lower = c.name?.toLowerCase() || '';
            carrierNameMap.set(lower, c);
            carrierNormMap.set(this.normalizeName(c.name || ''), c);
            carrierIdMap.set(c.id, c);
            const validAliases = (c.aliases || []).filter((a: any) => typeof a === 'string' && a.trim() !== '');
            for (const alias of validAliases) {
                carrierAliasMap.set(alias.toLowerCase(), c);
                carrierAliasMap.set(this.normalizeName(alias), c);
            }
        }

        // 1b. Fast name classifier using pre-built maps (avoids re-iterating carriers)
        const classifyNameFast = (name: string | null | undefined): 'CALL_FLOW' | 'QUEUE_OR_RING_GROUP' | 'CARRIER_LINE' | 'SYSTEM' | 'NEXTIVA_INTERNAL_SYSTEM' | 'AGENT' | 'EMPTY' => {
            if (!name || name.trim() === '') return 'EMPTY';
            const lower = name.toLowerCase().trim();
            if (lower.startsWith('call flow')) return 'CALL_FLOW';
            if (this.QUEUE_NAMES.has(lower)) return 'QUEUE_OR_RING_GROUP';
            if (this.SYSTEM_NAMES.has(lower)) return 'SYSTEM';
            if (this.NEXTIVA_SYSTEM_PATTERN.test(name)) return 'NEXTIVA_INTERNAL_SYSTEM';
            if (carrierNameMap.has(lower) || carrierNormMap.has(this.normalizeName(name)) ||
                carrierAliasMap.has(lower) || carrierAliasMap.has(this.normalizeName(name))) {
                return 'CARRIER_LINE';
            }
            return 'AGENT';
        };

        // 1c. Pre-classify all legs and cache normalized phones/times
        interface EnrichedLeg {
            leg: DialerCallLeg;
            nameClass: string;
            phone: string;
            startMs: number;
            endMs: number;
        }
        const enrichedLegs: EnrichedLeg[] = legs.map(leg => ({
            leg,
            nameClass: classifyNameFast(leg.name),
            phone: this.normalizePhone(leg.from),
            startMs: new Date(leg.time).getTime(),
            endMs: new Date(leg.time).getTime() + leg.duration * 1000
        }));

        // 1d. Index enriched legs by normalized phone for O(1) session leg lookup
        const legsByPhone = new Map<string, EnrichedLeg[]>();
        for (const el of enrichedLegs) {
            const existing = legsByPhone.get(el.phone);
            if (existing) {
                existing.push(el);
            } else {
                legsByPhone.set(el.phone, [el]);
            }
        }

        // 1e. Build registry lookup map by DID
        const registryByDid = new Map<string, any>();
        for (const r of dbRegistry) {
            if (r.did_number_normalized) registryByDid.set(r.did_number_normalized, r);
            if (r.did_number_e164) registryByDid.set(r.did_number_e164, r);
        }
        const findRegistry = (did: string): any | undefined => {
            return registryByDid.get(did) ||
                   (did.startsWith('1') ? registryByDid.get(did.substring(1)) : undefined) ||
                   registryByDid.get('1' + did);
        };

        // 1f. Build DID inventory lookup map
        const inventoryByDid = new Map<string, any>();
        for (const inv of dbInventory) {
            inventoryByDid.set(inv.did_number_normalized, inv);
        }

        // 1g. Build user lookup maps
        const userByFullName = new Map<string, any>();
        const userByFirstName = new Map<string, any>();
        for (const u of dbUsers) {
            userByFullName.set(`${u.first_name} ${u.last_name}`.toLowerCase(), u);
            userByFirstName.set(u.first_name.toLowerCase(), u);
        }
        const aliasByName = new Map<string, any>();
        for (const a of dbAliases) {
            aliasByName.set(a.alias_name.toLowerCase(), a);
        }

        // 1h. Build membership lookup by user_id
        const membershipsByUser = new Map<string, any[]>();
        for (const m of dbMemberships) {
            const existing = membershipsByUser.get(m.user_id);
            if (existing) {
                existing.push(m);
            } else {
                membershipsByUser.set(m.user_id, [m]);
            }
        }

        const t1 = Date.now();

        // ── Phase 2: Identify anchors (O(n)) ────────────────────────────

        const anchors = enrichedLegs.filter(el => {
            const isCallFlow = el.nameClass === 'CALL_FLOW';
            const isQueue = el.nameClass === 'QUEUE_OR_RING_GROUP';
            const isExternal = el.leg.internal?.toLowerCase() === 'no';
            const isInbound = el.leg.direction?.toLowerCase() === 'inbound' || el.leg.direction?.toLowerCase() === 'terminating' || el.leg.call_type?.toLowerCase()?.includes('inbound');
            if (isCallFlow && isExternal && isInbound) return true;
            if (isQueue && isInbound) return true;
            return false;
        });

        // Deduplicate anchors: prefer call-flow over queue for same (phone, time)
        const anchorMap = new Map<string, EnrichedLeg>();
        for (const el of anchors) {
            const key = `${el.phone}__${el.leg.time}`;
            const existing = anchorMap.get(key);
            if (!existing) {
                anchorMap.set(key, el);
            } else {
                if (el.nameClass === 'CALL_FLOW' && existing.nameClass !== 'CALL_FLOW') {
                    anchorMap.set(key, el);
                } else if (el.nameClass === 'CALL_FLOW' && existing.nameClass === 'CALL_FLOW' && el.leg.duration > existing.leg.duration) {
                    anchorMap.set(key, el);
                }
            }
        }
        const dedupedAnchors = Array.from(anchorMap.values());

        // ── Phase 3: Pre-index anchors by phone for O(1) ambiguity check ─

        const anchorsByPhone = new Map<string, EnrichedLeg[]>();
        for (const el of dedupedAnchors) {
            const existing = anchorsByPhone.get(el.phone);
            if (existing) {
                existing.push(el);
            } else {
                anchorsByPhone.set(el.phone, [el]);
            }
        }

        const t2 = Date.now();

        // ── Phase 4: Build sessions (O(anchors × legs_per_phone)) ───────

        const timeWindowMs = timeWindowMinutes * 60 * 1000;
        const sessions: any[] = [];
        const uniqueCallersSet = new Set<string>();

        for (const aEl of dedupedAnchors) {
            const A = aEl.leg;
            const A_start = aEl.startMs;
            const A_end = aEl.endMs;
            const caller_phone = aEl.phone;
            const to_did = this.normalizeDid(A.to);

            // Find session legs from same-phone index (O(legs_per_phone) not O(all_legs))
            const candidateLegs = legsByPhone.get(caller_phone) || [];
            const sessionLegs: EnrichedLeg[] = candidateLegs.filter(el => {
                if (Math.abs(el.startMs - A_start) > timeWindowMs) return false;
                if (el.startMs < A_start - 5000) return false;
                if (el.endMs > A_end + 5000) return false;
                return true;
            });

            // Ambiguity check: only check anchors with same phone (O(anchors_per_phone))
            let isAmbiguous = false;
            const samePhoneAnchors = anchorsByPhone.get(caller_phone) || [];
            for (const otherEl of samePhoneAnchors) {
                if (otherEl === aEl) continue;
                if (otherEl.startMs <= A_end + 5000 && A_start <= otherEl.endMs + 5000) {
                    isAmbiguous = true;
                    break;
                }
            }

            // Resolve Carrier & Source Registry Match (O(1) map lookups)
            let carrierId: string | null = null;
            let carrierName: string | null = null;
            let didLabel: string | null = null;

            let registryId: string | null = null;
            let sourceType = 'UNKNOWN_REVIEW';
            let includeInPaidMediaCpa = false;
            let includeInAgentActivity = true;
            let includeInCloseRate = false;

            const registryMatch = findRegistry(to_did);

            if (registryMatch) {
                registryId = registryMatch.id;
                sourceType = registryMatch.source_type;
                includeInPaidMediaCpa = registryMatch.include_in_paid_media_cpa;
                includeInAgentActivity = registryMatch.include_in_agent_activity;
                includeInCloseRate = registryMatch.include_in_close_rate;
                
                if (registryMatch.carrier_id) {
                    carrierId = registryMatch.carrier_id;
                    carrierName = registryMatch.carrier_name;
                }
                if (registryMatch.did_label) {
                    didLabel = registryMatch.did_label;
                }
            } else {
                const flowLower = A.name?.toLowerCase() || '';
                const didClean = to_did.replace(/\D/g, '');
                
                if (flowLower.includes('mcf') || didClean === '8009762425' || didClean === '18009762425') {
                    sourceType = 'INTERNAL_MCF';
                    includeInPaidMediaCpa = false;
                    includeInAgentActivity = true;
                    includeInCloseRate = false;
                } else {
                    sourceType = 'UNKNOWN_REVIEW';
                    includeInPaidMediaCpa = false;
                    includeInAgentActivity = true;
                    includeInCloseRate = false;
                }
            }

            // Standard DID mapping fallback (O(1) map lookup)
            if (!carrierId) {
                const didMatch = inventoryByDid.get(to_did);
                if (didMatch) {
                    didLabel = didLabel || didMatch.label;
                    carrierId = didMatch.carrier_id;

                    if (!carrierId && didLabel) {
                        const parts = didLabel.split(' - ');
                        if (parts.length >= 2) {
                            const extractedName = parts[1].trim().toLowerCase();
                            const c = carrierNameMap.get(extractedName) || carrierAliasMap.get(extractedName);
                            if (c) {
                                carrierId = c.id;
                                carrierName = c.name;
                            }
                        }
                    }

                    if (carrierId) {
                        const c = carrierIdMap.get(carrierId);
                        carrierName = c ? c.name : (carrierName || 'Unknown');
                    }
                }
            }

            // Call Flow Name matching fallback
            if (!carrierId) {
                const flowNameClean = A.name.replace(/^call flow\s*/i, '').trim().toLowerCase();
                const flowNameNorm = flowNameClean.replace(/[^a-z0-9]/g, '');
                // Try direct carrier name/alias match first (O(1))
                let aliasMatch = carrierNameMap.get(flowNameClean) || carrierNormMap.get(flowNameNorm) ||
                                 carrierAliasMap.get(flowNameClean) || carrierAliasMap.get(flowNameNorm);
                // Fallback to substring match (O(carriers), but carriers list is small ~15)
                if (!aliasMatch) {
                    aliasMatch = dbCarriers.find(c => {
                        const cName = c.name?.toLowerCase()?.replace(/[^a-z0-9]/g, '') || '';
                        const validAliases = (c.aliases || []).filter((a: any) => typeof a === 'string' && a.trim() !== '');
                        return cName.includes(flowNameNorm) || flowNameNorm.includes(cName) || 
                               (validAliases.length > 0 && validAliases.some((a: string) => {
                                   const aName = a?.toLowerCase()?.replace(/[^a-z0-9]/g, '') || '';
                                   return aName.includes(flowNameNorm) || flowNameNorm.includes(aName);
                               }));
                    });
                }

                if (aliasMatch) {
                    carrierId = aliasMatch.id;
                    carrierName = aliasMatch.name;
                }
            }

            // Agent resolution using pre-classified legs (no re-classification needed)
            const agentLegs = sessionLegs.filter(el =>
                el.nameClass === 'AGENT' && el.leg.name && el.leg.name.trim() !== ''
            );

            let matchedAgentName = '';
            let agentId: string | null = null;
            let orgId: string | null = null;
            let managerId: string | null = null;
            let membershipRole: string | null = null;
            let confidence = 'HIGH';
            let needsReview = isAmbiguous || !carrierId || !registryMatch;
            let answered = false;
            let durationSeconds = A.duration;

            if (!registryMatch) {
                confidence = 'LOW';
            }

            if (agentLegs.length > 0) {
                const answeredLegs = agentLegs.filter(el => el.leg.answered?.toLowerCase() === 'yes' && el.leg.duration > 0);
                let selectedEl = agentLegs[0];
                if (answeredLegs.length > 0) {
                    selectedEl = answeredLegs.reduce((max, curr) => curr.leg.duration > max.leg.duration ? curr : max, answeredLegs[0]);
                }
                
                matchedAgentName = selectedEl.leg.name;
                answered = selectedEl.leg.answered?.toLowerCase() === 'yes' && selectedEl.leg.duration > 0;
                durationSeconds = Math.max(...sessionLegs.map(el => el.leg.duration));

                // Match CRM user (O(1) map lookup)
                const userClean = matchedAgentName.trim().toLowerCase();
                const directUser = userByFullName.get(userClean) || userByFirstName.get(userClean);
                const aliasUser = aliasByName.get(userClean);
                const resolvedUserId = directUser?.id || aliasUser?.user_id || null;

                if (resolvedUserId) {
                    agentId = resolvedUserId;

                    // Membership resolution (O(1) map lookup)
                    const memberships = membershipsByUser.get(resolvedUserId) || [];
                    if (memberships.length === 1) {
                        orgId = memberships[0].organization_id;
                        managerId = memberships[0].reports_to_user_id;
                        membershipRole = memberships[0].membership_role;
                    } else {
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
                legs: sessionLegs.map(el => el.leg),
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
                confidence,
                call_source_registry_id: registryId,
                source_type: sourceType,
                include_in_paid_media_cpa: includeInPaidMediaCpa,
                include_in_agent_activity: includeInAgentActivity,
                include_in_close_rate: includeInCloseRate
            });
        }

        const t3 = Date.now();
        console.log(`[Session Reconstruction] ${legs.length} legs → ${sessions.length} sessions | Index: ${t1 - t0}ms, Anchors: ${t2 - t1}ms, Build: ${t3 - t2}ms, Total: ${t3 - t0}ms`);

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

            const { rows: dbRegistry } = await client.query(`
                SELECT id, source_name, source_type, did_number_normalized, did_number_e164, did_label, call_flow_name, queue_name, carrier_id, carrier_name, organization_id, owner_type, cost_model, include_in_paid_media_cpa, include_in_agent_activity, include_in_close_rate 
                FROM call_source_registry 
                WHERE is_active = true
            `);

            // 3. Reconstruct Sessions
            const sessions = this.reconstructSessions(legs, dbCarriers, dbInventory, dbUsers, dbAliases, dbMemberships, dbRegistry);

            result.estimated_sessions = sessions.length;

            const unmatchedCarriersSet = new Set<string>();
            const unmatchedAgentsSet = new Set<string>();
            const uniqueCallersSet = new Set<string>();

            let googleAdsSessionsCount = 0;
            let internalNonPaidSessionsCount = 0;
            let unclassifiedReviewSessionsCount = 0;
            let excludedFromCpaCount = 0;
            let eligibleForAgentCpaCount = 0;
            const unclassifiedSourcesMap = new Map<string, any>();

            sessions.forEach(s => {
                if (s.source_type === 'PAID_MEDIA_GOOGLE_ADS') {
                    googleAdsSessionsCount++;
                } else if (s.source_type === 'INTERNAL_MCF' || s.source_type === 'EXISTING_CLIENT_SERVICE') {
                    internalNonPaidSessionsCount++;
                } else if (s.source_type === 'UNKNOWN_REVIEW') {
                    unclassifiedReviewSessionsCount++;
                }

                if (!s.include_in_paid_media_cpa) {
                    excludedFromCpaCount++;
                }

                if (s.include_in_paid_media_cpa && s.is_qualified_call && s.agent_id) {
                    eligibleForAgentCpaCount++;
                }

                if (!s.carrier_id) unmatchedCarriersSet.add(s.did || s.anchor.name);
                if (s.needs_review && s.agent_name && s.agent_name !== 'Unmatched Agent') unmatchedAgentsSet.add(s.agent_name);
                uniqueCallersSet.add(s.caller_phone);
                if (s.is_qualified_call) result.qualified_calls++;

                if (!s.call_source_registry_id) {
                    const key = `${s.did}_${s.anchor.name}`;
                    const existing = unclassifiedSourcesMap.get(key);
                    const maskedCaller = s.caller_phone.length >= 10 
                        ? `${s.caller_phone.substring(0, 4)}***${s.caller_phone.substring(s.caller_phone.length - 4)}`
                        : s.caller_phone;

                    if (existing) {
                        existing.raw_call_count++;
                        if (s.is_unique_caller) existing.unique_caller_count++;
                        if (s.is_qualified_call) existing.qualified_call_count++;
                        if (existing.sample_callers.length < 3 && !existing.sample_callers.includes(maskedCaller)) {
                            existing.sample_callers.push(maskedCaller);
                        }
                    } else {
                        const recType = (s.anchor.name?.toLowerCase().includes('mcf') || s.did === '18009762425' || s.did === '8009762425')
                            ? 'INTERNAL_MCF'
                            : 'UNKNOWN_REVIEW';
                        unclassifiedSourcesMap.set(key, {
                            did: s.did,
                            call_flow_name: s.anchor.name,
                            queue_name: s.anchor.name,
                            raw_call_count: 1,
                            unique_caller_count: s.is_unique_caller ? 1 : 0,
                            qualified_call_count: s.is_qualified_call ? 1 : 0,
                            sample_callers: [maskedCaller],
                            recommended_source_type: recType
                        });
                    }
                }
            });

            result.unique_callers = uniqueCallersSet.size;
            result.unmatched_carriers = unmatchedCarriersSet.size;
            result.unmatched_agents = unmatchedAgentsSet.size;
            result.google_ads_sessions_count = googleAdsSessionsCount;
            result.internal_non_paid_sessions_count = internalNonPaidSessionsCount;
            result.unclassified_review_sessions_count = unclassifiedReviewSessionsCount;
            result.excluded_from_cpa_count = excludedFromCpaCount;
            result.eligible_for_agent_cpa_count = eligibleForAgentCpaCount;
            result.unclassified_sources_list = Array.from(unclassifiedSourcesMap.values());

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
                needs_review: s.needs_review,
                source_type: s.source_type,
                include_in_paid_media_cpa: s.include_in_paid_media_cpa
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
            const chunkSize = 1000;
            for (let i = 0; i < legs.length; i += chunkSize) {
                const chunk = legs.slice(i, i + chunkSize);
                const values: any[] = [];
                const placeholders: string[] = [];
                chunk.forEach((leg, idx) => {
                    const offset = idx * 15;
                    placeholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, $${offset+8}, $${offset+9}, $${offset+10}, $${offset+11}, $${offset+12}, $${offset+13}, $${offset+14}, $${offset+15}, 'VALID')`);
                    values.push(batchId, JSON.stringify(leg), leg.call_type, leg.name, leg.time, leg.duration, leg.direction, leg.answered, leg.state, leg.from, this.normalizePhone(leg.from), leg.to, this.normalizeDid(leg.to), leg.internal, leg.external);
                });
                await client.query(`
                    INSERT INTO call_import_rows (
                        import_batch_id, raw_row_json, call_type, name, time, duration_seconds,
                        direction, answered, state, from_phone_raw, from_phone_normalized,
                        to_raw, to_normalized, internal, external, validation_status
                    ) VALUES ${placeholders.join(', ')}
                `, values);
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

            const { rows: dbRegistry } = await client.query(`
                SELECT id, source_name, source_type, did_number_normalized, did_number_e164, did_label, call_flow_name, queue_name, carrier_id, carrier_name, organization_id, owner_type, cost_model, include_in_paid_media_cpa, include_in_agent_activity, include_in_close_rate 
                FROM call_source_registry 
                WHERE is_active = true
            `);

            // 4. Reconstruct sessions and map to call facts
            const sessions = this.reconstructSessions(legs, dbCarriers, dbInventory, dbUsers, dbAliases, dbMemberships, dbRegistry);

            console.log(`Compiling ${sessions.length} call sessions...`);
            const sessionChunkSize = 1000;
            for (let i = 0; i < sessions.length; i += sessionChunkSize) {
                const chunk = sessions.slice(i, i + sessionChunkSize);
                const values: any[] = [];
                const placeholders: string[] = [];
                chunk.forEach((s, idx) => {
                    const offset = idx * 29;
                    placeholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, $${offset+8}, $${offset+9}, $${offset+10}, $${offset+11}, $${offset+12}, $${offset+13}, $${offset+14}, $${offset+15}, $${offset+16}, $${offset+17}, $${offset+18}, $${offset+19}, $${offset+20}, $${offset+21}, $${offset+22}, $${offset+23}, $${offset+24}, $${offset+25}, 60, $${offset+26}, $${offset+27}, $${offset+28}, $${offset+29})`);
                    values.push(sourceSystem, batchId, s.session_key, s.call_date, s.call_start_time, s.call_end_time, s.caller_phone, s.did, s.did_label, s.carrier_id, s.carrier_name, s.anchor.name, s.anchor.name, s.agent_id, s.agent_name, s.agent_id ? 'DIRECT_NAME' : 'UNMATCHED', s.organization_id, s.manager_id, s.duration_seconds, s.answered, !s.answered, false, s.is_unique_caller, s.is_repeat_call, s.is_qualified_call, s.needs_review, s.confidence, s.call_source_registry_id, s.source_type);
                });
                await client.query(`
                    INSERT INTO call_facts (
                        source_system, import_batch_id, call_session_key, call_date,
                        call_start_time, call_end_time, from_phone_normalized, to_did_normalized,
                        did_label, carrier_id, carrier_name, queue_name, call_flow_name,
                        agent_id, agent_name_raw, agent_match_method, organization_id, manager_id,
                        duration_seconds, answered, missed, abandoned, is_unique_caller,
                        is_repeat_call, is_qualified_call, qualification_threshold_seconds, needs_review, confidence,
                        call_source_registry_id, source_type
                    ) VALUES ${placeholders.join(', ')}
                `, values);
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

                // Count qualified unique call facts in this daily group (filtered strictly to PAID_MEDIA_GOOGLE_ADS)
                const qCallsRes = await client.query(`
                    SELECT id, agent_id, organization_id, paid_media_campaign_mapping_id
                    FROM (
                        SELECT cf.id, cf.agent_id, cf.organization_id,
                               (SELECT id FROM paid_media_campaign_mappings pmcm 
                                WHERE pmcm.carrier_id = cf.carrier_id AND pmcm.status = 'ACTIVE' LIMIT 1) as paid_media_campaign_mapping_id
                        FROM call_facts cf
                        WHERE cf.import_batch_id = $1 AND cf.carrier_id = $2 AND cf.call_date = $3
                          AND cf.is_qualified_call = true AND cf.needs_review = false
                          AND cf.source_type = 'PAID_MEDIA_GOOGLE_ADS'
                    ) sub
                `, [batchId, cId, sDate]);

                const totalQualified = qCallsRes.rows.length;

                if (totalQualified > 0) {
                    const costPerCall = dailySpend / totalQualified;
                    console.log(`Allocating daily spend of $${dailySpend} for carrier ${cId} on ${sDate} across ${totalQualified} qualified calls (Cost/Call: $${costPerCall.toFixed(2)})`);

                    const chunkValues: any[] = [];
                    const chunkPlaceholders: string[] = [];
                    qCallsRes.rows.forEach((call, idx) => {
                        const targetOrgId = call.organization_id || "11111111-1111-1111-1111-111111111111";
                        const offset = idx * 7;
                        chunkPlaceholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, 'CALL_SHARE')`);
                        chunkValues.push(call.id, sDate, cId, call.paid_media_campaign_mapping_id, call.agent_id, targetOrgId, costPerCall);
                    });
                    
                    if (chunkValues.length > 0) {
                        await client.query(`
                            INSERT INTO call_spend_allocations (
                                call_fact_id, spend_date, carrier_id,
                                paid_media_campaign_mapping_id, agent_id,
                                organization_id, allocated_spend, allocation_basis
                            ) VALUES ${chunkPlaceholders.join(', ')}
                        `, chunkValues);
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
