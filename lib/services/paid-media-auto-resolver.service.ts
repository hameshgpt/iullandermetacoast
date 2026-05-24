import { PoolClient } from 'pg';

export interface UnmappedSuggestionDto {
    google_customer_id: string;
    campaign_id: string;
    campaign_name: string;
    ad_group_id: string | null;
    ad_group_name: string | null;
    spend_total: number;
    row_count: number;
    suggested_carrier_id: string | null;
    suggested_carrier_name: string | null;
    suggested_did_number: string | null;
    suggested_did_label: string | null;
    suggested_landing_url: string | null;
    suggested_organization_id: string;
    suggested_allocation_mode: 'DIRECT_ORG';
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
    reason: string;
    suggested_match_type: 'EXACT_LANDING_URL' | 'DID_MATCH' | 'EXACT_CAMPAIGN' | 'ALIAS_SLUG' | 'NEEDS_REVIEW';
}

export interface CallAssetInputDto {
    google_customer_id: string;
    campaign_id?: string;
    campaign_name: string;
    ad_group_id?: string;
    ad_group_name?: string;
    call_asset_phone_number: string;
}

export class PaidMediaAutoResolverService {
    /**
     * Scans all unallocated spend in the database and generates intelligent mapping suggestions,
     * strictly excluding campaigns that already have an active mapping (Priority A).
     */
    static async suggestMappings(client: PoolClient): Promise<UnmappedSuggestionDto[]> {
        // 1. Fetch all distinct unallocated campaign groupings that do NOT have active campaign mappings (Priority A filtering)
        const unallocatedRes = await client.query(`
            SELECT 
                sr.source_campaign_id as campaign_id, 
                sr.campaign_name, 
                sr.source_ad_group_id as ad_group_id, 
                sr.ad_group_name,
                sr.source_account_id as google_customer_id,
                COUNT(*)::int as row_count,
                SUM(sa.allocated_amount::numeric)::float as spend_total,
                MAX(sr.metadata->>'landing_url') as landing_url,
                MAX(sr.metadata->>'did_number') as did_number,
                MAX(sr.metadata->>'did_label') as did_label
            FROM spend_allocations sa
            JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
            WHERE sa.allocation_basis = 'UNALLOCATED'
              AND NOT EXISTS (
                  SELECT 1 FROM paid_media_campaign_mappings cm
                  WHERE cm.status = 'ACTIVE'
                    AND cm.google_customer_id = sr.source_account_id
                    AND (
                        -- Priority A.1 & A.2: Exact ad group ID or campaign ID match
                        (cm.campaign_id = sr.source_campaign_id AND (cm.ad_group_id = sr.source_ad_group_id OR cm.ad_group_id IS NULL OR cm.ad_group_id = ''))
                        OR
                        -- Priority A.3: Exact DID match
                        (sr.metadata->>'did_number' IS NOT NULL AND REGEXP_REPLACE(cm.did_number, '[\\s\\-\\(\\)\\+]', '', 'g') = REGEXP_REPLACE(sr.metadata->>'did_number', '[\\s\\-\\(\\)\\+]', '', 'g'))
                        OR
                        -- Priority A.4: Exact landing URL match (via inventory)
                        EXISTS (
                            SELECT 1 FROM carrier_did_inventory cdi
                            WHERE cdi.did_number_normalized = REGEXP_REPLACE(cm.did_number, '[\\s\\-\\(\\)\\+]', '', 'g')
                              AND cdi.landing_url IS NOT NULL
                              AND sr.metadata->>'landing_url' IS NOT NULL
                              AND LOWER(sr.metadata->>'landing_url') LIKE '%' || LOWER(cdi.landing_url) || '%'
                        )
                        OR
                        -- Priority A.5: Configured name pattern (exact campaign name match)
                        (cm.campaign_name = sr.campaign_name)
                    )
              )
            GROUP BY sr.source_campaign_id, sr.campaign_name, sr.source_ad_group_id, sr.ad_group_name, sr.source_account_id
            ORDER BY spend_total DESC
        `);

        // 2. Fetch all carrier inventory
        const inventoryRes = await client.query(`
            SELECT carrier_id, carrier_name, did_number, did_number_normalized, did_label, landing_url, landing_path 
            FROM carrier_did_inventory 
            WHERE is_active = true
        `);
        const inventory = inventoryRes.rows;

        // 3. Fetch all carrier name aliases with slugs
        const aliasesRes = await client.query(`
            SELECT ca.carrier_id, c.name as carrier_name, ca.alias, ca.slug, ca.confidence_weight 
            FROM paid_media_carrier_aliases ca
            JOIN carriers c ON ca.carrier_id = c.id
            WHERE ca.is_active = true
        `);
        const carrierAliases = aliasesRes.rows;

        // 4. Fetch all active campaign name patterns (for B.3 match pattern check)
        const namePatternsRes = await client.query(`
            SELECT campaign_name, carrier_id, carrier as carrier_name, did_number, did_label, organization_id, allocation_mode
            FROM paid_media_campaign_mappings
            WHERE status = 'ACTIVE' AND campaign_name IS NOT NULL AND campaign_name != ''
        `);
        const activeNameMappings = namePatternsRes.rows;

        // 5. Fetch all canonical carriers (Amendment 3: to resolve canonical carrier_id for matching names)
        const carriersRes = await client.query('SELECT id, name FROM carriers');
        const carriers = carriersRes.rows;

        const suggestions: UnmappedSuggestionDto[] = [];
        const defaultOrgId = '11111111-1111-1111-1111-111111111111'; // Meta Coast HQ

        for (const row of unallocatedRes.rows) {
            let suggestedCarrierId: string | null = null;
            let suggestedCarrierName: string | null = null;
            let suggestedDidNumber: string | null = null;
            let suggestedDidLabel: string | null = null;
            let suggestedLandingUrl: string | null = null;
            let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
            let reason = 'Needs manual campaign/carrier mapping configuration';
            let suggestedMatchType: 'EXACT_LANDING_URL' | 'DID_MATCH' | 'EXACT_CAMPAIGN' | 'ALIAS_SLUG' | 'NEEDS_REVIEW' = 'NEEDS_REVIEW';

            const cNameLower = (row.campaign_name || '').toLowerCase();
            const agNameLower = (row.ad_group_name || '').toLowerCase();

            // Match Flag
            let matched = false;

            // 1. Exact Final URL / Landing URL match to carrier inventory (Priority B.1 - HIGH confidence)
            if (!matched && row.landing_url) {
                const cleanUrl = row.landing_url.trim().toLowerCase();
                const match = inventory.find(inv => inv.landing_url && (cleanUrl === inv.landing_url.toLowerCase() || cleanUrl.includes(inv.landing_url.toLowerCase())));
                if (match) {
                    suggestedCarrierId = match.carrier_id;
                    suggestedCarrierName = match.carrier_name;
                    suggestedDidNumber = match.did_number;
                    suggestedDidLabel = match.did_label;
                    suggestedLandingUrl = match.landing_url;
                    confidence = 'HIGH';
                    reason = `Exact Landing URL match: ${match.landing_url}`;
                    suggestedMatchType = 'EXACT_LANDING_URL';
                    matched = true;
                }
            }

            // 2. Exact DID number match to carrier DID inventory (Priority B.2 - HIGH confidence)
            if (!matched && row.did_number) {
                const norm = row.did_number.replace(/[\s\-\(\)\+]/g, '');
                const match = inventory.find(inv => inv.did_number_normalized === norm);
                if (match) {
                    suggestedCarrierId = match.carrier_id;
                    suggestedCarrierName = match.carrier_name;
                    suggestedDidNumber = match.did_number;
                    suggestedDidLabel = match.did_label;
                    suggestedLandingUrl = match.landing_url;
                    confidence = 'HIGH';
                    reason = `Exact DID Number match: ${match.did_number}`;
                    suggestedMatchType = 'DID_MATCH';
                    matched = true;
                }
            }

            // 3. Exact configured campaign naming pattern match (Priority B.3 - HIGH confidence)
            if (!matched) {
                const match = activeNameMappings.find(cm => cm.campaign_name && cm.campaign_name.toLowerCase() === row.campaign_name.toLowerCase());
                if (match) {
                    suggestedCarrierId = match.carrier_id;
                    suggestedCarrierName = match.carrier_name;
                    suggestedDidNumber = match.did_number;
                    suggestedDidLabel = match.did_label;
                    suggestedLandingUrl = null;
                    confidence = 'HIGH';
                    reason = `Exact campaign name match to configured pattern: "${match.campaign_name}"`;
                    suggestedMatchType = 'EXACT_CAMPAIGN';
                    matched = true;
                }
            }

            // 4. Carrier Name Slug Match (Priority B.4 - MEDIUM or LOW with conflict prevention)
            if (!matched) {
                const matchedCarriers = new Map<string, { id: string; name: string; alias: string; slug: string }>();
                
                for (const ca of carrierAliases) {
                    const escapedAlias = ca.alias.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
                    const regex = new RegExp(`\\b${escapedAlias}\\b`, 'i');
                    if (regex.test(cNameLower) || regex.test(agNameLower)) {
                        matchedCarriers.set(ca.carrier_id, { id: ca.carrier_id, name: ca.carrier_name, alias: ca.alias, slug: ca.slug });
                    }
                }

                if (matchedCarriers.size === 1) {
                    // Exactly one carrier matched unambiguously -> MEDIUM confidence
                    const match = Array.from(matchedCarriers.values())[0];
                    suggestedCarrierId = match.id;
                    suggestedCarrierName = match.name;
                    confidence = 'MEDIUM';
                    reason = `Matched carrier alias slug: "${match.alias}"`;
                    suggestedMatchType = 'ALIAS_SLUG';
                    matched = true;
                    
                    // Attempt to backfill DID details from inventory if a primary exists
                    const primaryDid = inventory.find(inv => inv.carrier_id === match.id);
                    if (primaryDid) {
                        suggestedDidNumber = primaryDid.did_number;
                        suggestedDidLabel = primaryDid.did_label;
                        suggestedLandingUrl = primaryDid.landing_url;
                    }
                } else if (matchedCarriers.size > 1) {
                    // Conflict: name contains aliases for multiple distinct carriers! -> LOW confidence
                    const names = Array.from(matchedCarriers.values()).map(c => c.name);
                    confidence = 'LOW';
                    reason = `Conflict: Multiple carriers detected in names (${names.join(', ')})`;
                    suggestedMatchType = 'NEEDS_REVIEW';
                    matched = true;
                }
            }

            // Amendment 3: Ensure canonical carrier_id is stamped if carrier is resolved
            if (suggestedCarrierName && !suggestedCarrierId) {
                const canonicalCarrier = carriers.find(c => c.name.toLowerCase() === suggestedCarrierName.toLowerCase());
                if (canonicalCarrier) {
                    suggestedCarrierId = canonicalCarrier.id;
                } else {
                    const aliasMatch = carrierAliases.find(a => a.carrier_name.toLowerCase() === suggestedCarrierName.toLowerCase());
                    if (aliasMatch) {
                        suggestedCarrierId = aliasMatch.carrier_id;
                    }
                }
            }

            suggestions.push({
                google_customer_id: row.google_customer_id,
                campaign_id: row.campaign_id,
                campaign_name: row.campaign_name,
                ad_group_id: row.ad_group_id === 'UNSPECIFIED' ? null : row.ad_group_id,
                ad_group_name: row.ad_group_name === 'UNSPECIFIED' ? null : row.ad_group_name,
                spend_total: row.spend_total,
                row_count: row.row_count,
                suggested_carrier_id: suggestedCarrierId,
                suggested_carrier_name: suggestedCarrierName,
                suggested_did_number: suggestedDidNumber,
                suggested_did_label: suggestedDidLabel,
                suggested_landing_url: suggestedLandingUrl,
                suggested_organization_id: defaultOrgId,
                suggested_allocation_mode: 'DIRECT_ORG',
                confidence,
                reason,
                suggested_match_type: suggestedMatchType
            });
        }

        return suggestions;
    }

    /**
     * Ingests Google Ads Call Assets and creates mappings instantly from exact DID inventory matches.
     * Fulfills exact DID match HIGH confidence campaign mapping requirements.
     */
    static async ingestCallAssets(client: PoolClient, rows: CallAssetInputDto[], userId: string): Promise<{ successCount: number; createdMappings: any[] }> {
        // Fetch carrier inventory to match DID
        const inventoryRes = await client.query(`
            SELECT carrier_id, carrier_name, did_number, did_number_normalized, did_label, landing_url 
            FROM carrier_did_inventory 
            WHERE is_active = true
        `);
        const inventory = inventoryRes.rows;

        // Fetch carriers for name matching lookup
        const carriersRes = await client.query('SELECT id, name FROM carriers');
        const carriers = carriersRes.rows;

        let successCount = 0;
        const createdMappings: any[] = [];
        const defaultOrgId = '11111111-1111-1111-1111-111111111111'; // Meta Coast HQ

        for (const row of rows) {
            const norm = row.call_asset_phone_number.replace(/[\s\-\(\)\+]/g, '');
            const match = inventory.find(inv => inv.did_number_normalized === norm);

            if (match) {
                // Resolve canonical carrier_id
                let carrierId = match.carrier_id;
                const carrierName = match.carrier_name;
                
                if (!carrierId && carrierName) {
                    const canonical = carriers.find(c => c.name.toLowerCase() === carrierName.toLowerCase());
                    if (canonical) {
                        carrierId = canonical.id;
                    }
                }

                // Check duplicate guard
                const mappingCheck = await client.query(`
                    SELECT id FROM paid_media_campaign_mappings
                    WHERE google_customer_id = $1
                    AND campaign_id = $2
                    AND COALESCE(ad_group_id, '') = COALESCE($3, '')
                    AND status = 'ACTIVE'
                    LIMIT 1
                `, [row.google_customer_id, row.campaign_id || 'UNSPECIFIED', row.ad_group_id || null]);

                if (mappingCheck.rows.length === 0) {
                    const insRes = await client.query(`
                        INSERT INTO paid_media_campaign_mappings (
                            google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name,
                            did_number, did_label, carrier, carrier_id, source, organization_id, agent_id,
                            allocation_mode, status, mapping_confidence, mapping_notes,
                            mapping_match_type, created_by_user_id, updated_by_user_id
                        ) VALUES (
                            $1, $2, $3, $4, $5, $6, $7, $8, $9, 'CALL_ASSET_BRIDGE', $10, NULL, 'DIRECT_ORG', 'ACTIVE', 'HIGH', $11,
                            'EXACT_DID_CALL_ASSET', $12, $13
                        ) RETURNING *
                    `, [
                        row.google_customer_id, row.campaign_id || 'UNSPECIFIED', row.campaign_name,
                        row.ad_group_id || null, row.ad_group_name || null,
                        match.did_number, match.did_label,
                        carrierName, carrierId, defaultOrgId,
                        `Auto-created via Call Asset DID bridge match: ${match.did_number}`,
                        userId, userId
                    ]);

                    createdMappings.push(insRes.rows[0]);
                    successCount++;

                    // Dynamically resolve and attribute unallocated rows for this campaign immediately! (Idempotent backfill)
                    const checkUnallocated = await client.query(`
                        SELECT sa.id, sa.allocated_amount
                        FROM spend_allocations sa
                        JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                        WHERE sr.source_campaign_id = $1 AND sa.allocation_basis = 'UNALLOCATED'
                    `, [row.campaign_id || 'UNSPECIFIED']);

                    if (checkUnallocated.rows.length > 0) {
                        const allocationIds = checkUnallocated.rows.map(r => r.id);
                        await client.query(`
                            UPDATE spend_allocations
                            SET allocation_basis = 'DIRECT_MATCH',
                                organization_id = $1,
                                agent_id = NULL,
                                allocated_by_user_id = $2,
                                allocated_at = NOW(),
                                paid_media_campaign_mapping_id = $3,
                                previous_allocation_basis = 'UNALLOCATED',
                                notes = $4
                            WHERE id = ANY($5)
                        `, [
                            defaultOrgId,
                            userId,
                            insRes.rows[0].id,
                            `Resolved via Call Asset auto-created mapping ID: ${insRes.rows[0].id}`,
                            allocationIds
                        ]);
                    }
                }
            }
        }

        return { successCount, createdMappings };
    }

    /**
     * Applies a list of selected suggestions to create mappings and idempotently resolve unallocated spend.
     * Fulfills Amendment 5 (reversible audit records) and Amendment 7 (idempotency).
     */
    static async applyMappings(client: PoolClient, suggestions: UnmappedSuggestionDto[], userId: string): Promise<{ successCount: number; spendAllocated: number }> {
        let successCount = 0;
        let spendAllocated = 0;

        for (const sugg of suggestions) {
            // Re-verify that campaign is still unmapped or has unallocated spend
            const checkUnallocated = await client.query(`
                SELECT sa.id, sa.allocated_amount
                FROM spend_allocations sa
                JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                WHERE sr.source_campaign_id = $1 AND sa.allocation_basis = 'UNALLOCATED'
            `, [sugg.campaign_id]);

            if (checkUnallocated.rows.length === 0) {
                // Already resolved or mapped, skip to prevent duplicates
                continue;
            }

            // 1. Create or fetch campaign mapping rule (Amendment 7 - Idempotent mapping creation)
            const mappingCheck = await client.query(`
                SELECT id FROM paid_media_campaign_mappings
                WHERE google_customer_id = $1
                AND campaign_id = $2
                AND COALESCE(ad_group_id, '') = COALESCE($3, '')
                AND status = 'ACTIVE'
                LIMIT 1
            `, [sugg.google_customer_id, sugg.campaign_id, sugg.ad_group_id]);

            let mappingId: string;

            if (mappingCheck.rows.length > 0) {
                mappingId = mappingCheck.rows[0].id;
            } else {
                // Amendment 4: Save mapping_match_type, created_by_user_id, updated_by_user_id
                const insRes = await client.query(`
                    INSERT INTO paid_media_campaign_mappings (
                        google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name,
                        did_number, did_label, carrier, carrier_id, source, organization_id, agent_id,
                        allocation_mode, status, mapping_confidence, mapping_notes,
                        mapping_match_type, created_by_user_id, updated_by_user_id
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, 'AUTO_RESOLVER', $10, NULL, 'DIRECT_ORG', 'ACTIVE', $11, $12,
                        $13, $14, $15
                    ) RETURNING id
                `, [
                    sugg.google_customer_id, sugg.campaign_id, sugg.campaign_name,
                    sugg.ad_group_id, sugg.ad_group_name,
                    sugg.suggested_did_number, sugg.suggested_did_label,
                    sugg.suggested_carrier_name, sugg.suggested_carrier_id,
                    sugg.suggested_organization_id, sugg.confidence, sugg.reason,
                    sugg.suggested_match_type, userId, userId
                ]);
                mappingId = insRes.rows[0].id;
            }

            // 2. Resolve allocations reversibly and save auditable metadata (Amendment 5)
            const allocationIds = checkUnallocated.rows.map(r => r.id);
            const spendAttributed = checkUnallocated.rows.reduce((sum, r) => sum + parseFloat(r.allocated_amount), 0);

            if (allocationIds.length > 0) {
                await client.query(`
                    UPDATE spend_allocations
                    SET allocation_basis = 'DIRECT_MATCH',
                        organization_id = $1,
                        agent_id = NULL,
                        allocated_by_user_id = $2,
                        allocated_at = NOW(),
                        paid_media_campaign_mapping_id = $3,
                        previous_allocation_basis = 'UNALLOCATED',
                        notes = $4
                    WHERE id = ANY($5)
                `, [
                    sugg.suggested_organization_id,
                    userId,
                    mappingId,
                    `Resolved via bulk auto-resolver mapping rule ID: ${mappingId}`,
                    allocationIds
                ]);
            }

            // 3. Emit a highly detailed auditable system event (Amendment 5)
            await client.query(`
                INSERT INTO system_events (event_type, entity_type, entity_id, payload)
                VALUES ('AUTO_MAPPING_APPLIED', 'PAID_MEDIA_CAMPAIGN_MAPPING', $1, $2)
            `, [
                mappingId,
                JSON.stringify({
                    applied_by_user_id: userId,
                    applied_at: new Date().toISOString(),
                    previous_state: 'UNALLOCATED',
                    new_state: 'DIRECT_MATCH',
                    resolved_allocations_count: allocationIds.length,
                    spend_allocated: spendAttributed,
                    carrier_name: sugg.suggested_carrier_name,
                    organization_id: sugg.suggested_organization_id
                })
            ]);

            successCount++;
            spendAllocated += spendAttributed;
        }

        return { successCount, spendAllocated };
    }
}
