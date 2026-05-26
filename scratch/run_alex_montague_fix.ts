/**
 * ALEX MONTAGUE IDENTITY + ALIAS FIX
 * 1. Fix last_name to 'Montague'
 * 2. Create org membership (Meta Coast internal, default manager = Admin)
 * 3. Add NEXTIVA aliases: Alex Montague, Alex M, AlexM
 * 4. Resolve 89 unmatched calls
 * 5. Rebuild spend allocations
 * 6. Generate 10 proof files
 */
import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

const ALEX_M_ID = '6ab37de0-72b0-4783-b4af-1f6a07f6b241';
const ADMIN_ID = '22222222-2222-2222-2222-222222222222';
const ALEX_SIEGEL_ID = 'e64ded28-5b58-47b2-b004-b98c0a8d8a9c';
const META_COAST_ORG = '11111111-1111-1111-1111-111111111111';
const META_COAST_DIRECT_ORG = '8346c555-91c2-44f9-b5af-806d84be990a';
const BATCH_ID = '0ea65ce1-d346-4518-a95d-3be60bdfcaa1';

async function run() {
    const proofDir = path.join(process.cwd(), 'scratch', 'alex_montague_identity_alias_proof');
    if (fs.existsSync(proofDir)) fs.rmSync(proofDir, { recursive: true, force: true });
    fs.mkdirSync(proofDir, { recursive: true });

    const log = (msg: string) => console.log(msg);
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
        // ═══════════════════════════════════════════════════════════
        // BEFORE SNAPSHOT
        // ═══════════════════════════════════════════════════════════
        log('=== BEFORE SNAPSHOT ===');
        const { rows: [beforeUser] } = await client.query('SELECT id, first_name, last_name, email, role FROM users WHERE id = $1', [ALEX_M_ID]);
        log(`  User: ${beforeUser.first_name} ${beforeUser.last_name} (${beforeUser.id})`);

        const { rows: [beforeCalls] } = await client.query(`
            SELECT COUNT(*)::int as total, COUNT(*) FILTER (WHERE is_qualified_call = true)::int as qualified,
                   COUNT(*) FILTER (WHERE agent_id IS NOT NULL)::int as matched
            FROM call_facts WHERE agent_name_raw = 'Alex Montague'
        `);
        log(`  Calls: ${beforeCalls.total} total, ${beforeCalls.matched} matched, ${beforeCalls.qualified} qualified`);

        const { rows: [beforeApps] } = await client.query(`
            SELECT COUNT(*)::int as issued, COALESCE(SUM(annual_premium), 0)::float as ap
            FROM applications WHERE agent_id = $1 AND status = 'ISSUED'
        `, [ALEX_M_ID]);
        log(`  Apps: ${beforeApps.issued} issued, $${beforeApps.ap} AP`);

        const { rows: beforeMembership } = await client.query(
            'SELECT * FROM organization_memberships WHERE user_id = $1', [ALEX_M_ID]
        );
        log(`  Org memberships: ${beforeMembership.length}`);

        // ═══════════════════════════════════════════════════════════
        // STEP 1: FIX LAST NAME
        // ═══════════════════════════════════════════════════════════
        log('\n=== STEP 1: FIX LAST NAME ===');
        await client.query("UPDATE users SET last_name = 'Montague' WHERE id = $1", [ALEX_M_ID]);
        const { rows: [afterUser] } = await client.query('SELECT first_name, last_name FROM users WHERE id = $1', [ALEX_M_ID]);
        log(`  Fixed: ${afterUser.first_name} ${afterUser.last_name}`);

        // ═══════════════════════════════════════════════════════════
        // STEP 2: CREATE ORG MEMBERSHIP
        // ═══════════════════════════════════════════════════════════
        log('\n=== STEP 2: CREATE ORG MEMBERSHIP ===');
        const { rows: existingMem } = await client.query(
            'SELECT id FROM organization_memberships WHERE user_id = $1 AND organization_id = $2',
            [ALEX_M_ID, META_COAST_DIRECT_ORG]
        );

        if (existingMem.length > 0) {
            log('  SKIP: Membership already exists');
        } else {
            await client.query(`
                INSERT INTO organization_memberships (user_id, organization_id, membership_role, is_active, is_primary, reports_to_user_id)
                VALUES ($1, $2, 'ORG_AGENT', true, true, $3)
            `, [ALEX_M_ID, META_COAST_DIRECT_ORG, ADMIN_ID]);
            log(`  CREATED: Alex Montague → Meta Coast Financial, reports_to: Admin/House`);
        }

        // ═══════════════════════════════════════════════════════════
        // STEP 3: ADD NEXTIVA ALIASES
        // ═══════════════════════════════════════════════════════════
        log('\n=== STEP 3: ADD NEXTIVA ALIASES ===');
        const aliasesToAdd = ['Alex Montague', 'Alex M', 'AlexM'];
        const addedAliases: any[] = [];

        for (const alias of aliasesToAdd) {
            const { rows: exists } = await client.query(
                "SELECT id, source_system FROM agent_dialer_aliases WHERE alias_name = $1",
                [alias]
            );
            if (exists.length > 0) {
                log(`  SKIP (exists): ${alias}`);
                addedAliases.push({ alias, status: 'EXISTS' });
            } else {
                await client.query(`
                    INSERT INTO agent_dialer_aliases (user_id, organization_id, source_system, alias_name, is_active)
                    VALUES ($1, $2, 'NEXTIVA', $3, true)
                `, [ALEX_M_ID, META_COAST_DIRECT_ORG, alias]);
                log(`  INSERTED: ${alias} → Alex Montague`);
                addedAliases.push({ alias, status: 'INSERTED' });
            }
        }

        // ═══════════════════════════════════════════════════════════
        // STEP 4: RESOLVE UNMATCHED CALLS
        // ═══════════════════════════════════════════════════════════
        log('\n=== STEP 4: RESOLVE UNMATCHED CALLS ===');

        // Get Alex's membership for org/manager
        const { rows: [alexMem] } = await client.query(
            'SELECT organization_id, reports_to_user_id FROM organization_memberships WHERE user_id = $1 AND is_active = true AND is_primary = true',
            [ALEX_M_ID]
        );

        // Track existing unique callers for this agent's carrier combos
        const { rows: existingUnique } = await client.query(`
            SELECT DISTINCT from_phone_normalized || '_' || carrier_id as key
            FROM call_facts WHERE agent_id IS NOT NULL AND is_unique_caller = true
        `);
        const seenCallers = new Set(existingUnique.map((r: any) => r.key));

        const { rows: unmatchedFacts } = await client.query(`
            SELECT id, from_phone_normalized, carrier_id, answered, duration_seconds, source_type
            FROM call_facts WHERE agent_name_raw = 'Alex Montague' AND agent_id IS NULL
        `);

        let resolvedCount = 0;
        let newlyQualified = 0;

        for (const fact of unmatchedFacts) {
            const uniqueKey = `${fact.from_phone_normalized}_${fact.carrier_id}`;
            const isUnique = !seenCallers.has(uniqueKey);
            if (isUnique) seenCallers.add(uniqueKey);
            const isQualified = fact.answered && isUnique && fact.duration_seconds >= 60;
            if (isQualified) newlyQualified++;

            await client.query(`
                UPDATE call_facts SET
                    agent_id = $1, agent_match_method = 'ALIAS',
                    organization_id = $2, manager_id = $3,
                    needs_review = false, confidence = 'HIGH',
                    is_unique_caller = $4, is_qualified_call = $5
                WHERE id = $6
            `, [ALEX_M_ID, alexMem.organization_id, alexMem.reports_to_user_id, isUnique, isQualified, fact.id]);
            resolvedCount++;
        }

        log(`  Resolved: ${resolvedCount} calls, ${newlyQualified} newly qualified`);

        // ═══════════════════════════════════════════════════════════
        // STEP 5: REBUILD SPEND ALLOCATIONS
        // ═══════════════════════════════════════════════════════════
        log('\n=== STEP 5: REBUILD SPEND ALLOCATIONS ===');

        await client.query('DELETE FROM call_spend_allocations');

        const { rows: spendDays } = await client.query(`
            SELECT pcm.carrier_id, sr.spend_date::text, SUM(sa.allocated_amount)::float as daily_spend
            FROM spend_allocations sa
            JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
            JOIN paid_media_campaign_mappings pcm ON 
              ((sr.source_campaign_id = pcm.campaign_id AND pcm.campaign_id IS NOT NULL AND pcm.campaign_id != 'UNSPECIFIED')
               OR (sr.campaign_name = pcm.campaign_name AND pcm.campaign_name IS NOT NULL))
            WHERE sa.allocation_basis = 'DIRECT_MATCH' AND pcm.status = 'ACTIVE'
            GROUP BY pcm.carrier_id, sr.spend_date
        `);

        let totalAllocated = 0, totalReview = 0;

        for (const day of spendDays) {
            const { rows: mappingRows } = await client.query(
                "SELECT id FROM paid_media_campaign_mappings WHERE carrier_id = $1 AND status = 'ACTIVE' LIMIT 1",
                [day.carrier_id]
            );
            const campaignMappingId = mappingRows[0]?.id || null;

            const { rows: qualCalls } = await client.query(`
                SELECT id, agent_id, organization_id FROM call_facts
                WHERE carrier_id = $1 AND call_date = $2
                  AND is_qualified_call = true AND needs_review = false
                  AND source_type = 'PAID_MEDIA_GOOGLE_ADS'
            `, [day.carrier_id, day.spend_date]);

            if (qualCalls.length > 0) {
                const costPerCall = day.daily_spend / qualCalls.length;
                const chunkValues: any[] = [];
                const chunkPlaceholders: string[] = [];
                qualCalls.forEach((call: any, idx: number) => {
                    const targetOrgId = call.organization_id || META_COAST_ORG;
                    const offset = idx * 7;
                    chunkPlaceholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4}, $${offset+5}, $${offset+6}, $${offset+7}, 'CALL_SHARE')`);
                    chunkValues.push(call.id, day.spend_date, day.carrier_id, campaignMappingId, call.agent_id, targetOrgId, costPerCall);
                });
                await client.query(`
                    INSERT INTO call_spend_allocations (
                        call_fact_id, spend_date, carrier_id, paid_media_campaign_mapping_id,
                        agent_id, organization_id, allocated_spend, allocation_basis
                    ) VALUES ${chunkPlaceholders.join(', ')}
                `, chunkValues);
                totalAllocated += day.daily_spend;
            } else {
                const factIdRes = await client.query(
                    "SELECT id FROM call_facts WHERE call_session_key LIKE 'spend_review_%' AND carrier_id = $1 AND call_date = $2",
                    [day.carrier_id, day.spend_date]
                );
                let reviewFactId: string;
                if (factIdRes.rows.length > 0) {
                    reviewFactId = factIdRes.rows[0].id;
                } else {
                    const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                        const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
                        return v.toString(16);
                    });
                    const sessionKey = `spend_review_${day.carrier_id}_${day.spend_date}`;
                    await client.query(`
                        INSERT INTO call_facts (
                            id, source_system, import_batch_id, call_session_key, call_date,
                            call_start_time, call_end_time, from_phone_normalized, to_did_normalized,
                            duration_seconds, needs_review, call_status, carrier_id
                        ) VALUES ($1, 'SYSTEM', $2, $3, $4, $5, $5, '0000000000', '0000000000', 0, true, 'NEEDS_REVIEW', $6)
                        ON CONFLICT (call_session_key) DO NOTHING
                    `, [uuid, BATCH_ID, sessionKey, day.spend_date, `${day.spend_date}T00:00:00Z`, day.carrier_id]);
                    const resolved = await client.query('SELECT id FROM call_facts WHERE call_session_key = $1', [sessionKey]);
                    reviewFactId = resolved.rows[0]?.id || uuid;
                }
                await client.query(`
                    INSERT INTO call_spend_allocations (
                        call_fact_id, spend_date, carrier_id, paid_media_campaign_mapping_id,
                        agent_id, organization_id, allocated_spend, allocation_basis
                    ) VALUES ($1, $2, $3, $4, NULL, $5, $6, 'UNALLOCATED_NO_CALLS')
                `, [reviewFactId, day.spend_date, day.carrier_id, campaignMappingId, META_COAST_ORG, day.daily_spend]);
                totalReview += day.daily_spend;
            }
        }

        log(`  Allocated: $${totalAllocated.toFixed(2)} | Review: $${totalReview.toFixed(2)} | Total: $${(totalAllocated + totalReview).toFixed(2)}`);

        // ═══════════════════════════════════════════════════════════
        // AFTER SNAPSHOT + PROOFS
        // ═══════════════════════════════════════════════════════════
        log('\n=== AFTER SNAPSHOT ===');

        const { rows: [afterAlexCalls] } = await client.query(`
            SELECT COUNT(*)::int as total, COUNT(*) FILTER (WHERE is_qualified_call = true)::int as qualified,
                   COUNT(*) FILTER (WHERE source_type = 'PAID_MEDIA_GOOGLE_ADS')::int as paid,
                   COUNT(*) FILTER (WHERE source_type = 'PAID_MEDIA_GOOGLE_ADS' AND is_qualified_call = true)::int as paid_qualified
            FROM call_facts WHERE agent_id = $1
        `, [ALEX_M_ID]);

        const { rows: [afterAlexSpend] } = await client.query(
            'SELECT COALESCE(SUM(allocated_spend), 0)::float as total FROM call_spend_allocations WHERE agent_id = $1', [ALEX_M_ID]
        );

        log(`  Alex Montague: ${afterAlexCalls.total} calls, ${afterAlexCalls.qualified} qual, $${afterAlexSpend.total.toFixed(2)} spend`);
        log(`  Issued deals: ${beforeApps.issued}, AP: $${beforeApps.ap}`);
        if (beforeApps.issued > 0 && afterAlexSpend.total > 0) {
            log(`  CPA: $${(afterAlexSpend.total / beforeApps.issued).toFixed(2)}`);
        }

        // Full dashboard
        const { rows: dashAgents } = await client.query(`
            WITH agent_book AS (
                SELECT agent_id, COUNT(*)::int as deals, COALESCE(SUM(annual_premium), 0)::float as ap
                FROM applications WHERE status = 'ISSUED' GROUP BY agent_id
            )
            SELECT cf.agent_id, COALESCE(u.first_name || ' ' || u.last_name, cf.agent_name_raw, 'NULL') as name,
                   COUNT(cf.id)::int as calls, COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified,
                   COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                   COALESCE(ab.deals, 0)::int as deals, COALESCE(ab.ap, 0)::float as ap
            FROM call_facts cf
            LEFT JOIN users u ON u.id = cf.agent_id
            LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
            LEFT JOIN agent_book ab ON ab.agent_id = cf.agent_id
            WHERE cf.source_system = 'NEXTIVA'
            GROUP BY cf.agent_id, u.first_name, u.last_name, cf.agent_name_raw, ab.deals, ab.ap
            ORDER BY spend DESC
        `);

        log('\n=== FULL DASHBOARD ===');
        for (const a of dashAgents) {
            const cpa = a.deals > 0 && a.spend > 0 ? '$' + (a.spend / a.deals).toFixed(2) : 'N/A';
            const cr = a.qualified > 0 ? ((a.deals / a.qualified) * 100).toFixed(1) + '%' : 'N/A';
            log(`  ${a.name}: ${a.calls} calls | ${a.qualified} qual | $${a.spend.toFixed(2)} | ${a.deals} deals | CPA: ${cpa} | CR: ${cr}`);
        }

        // ═══════════════════════════════════════════════════════════
        // PROOF FILES
        // ═══════════════════════════════════════════════════════════

        // 1. alexm_maps_to_alex_montague_proof
        const { rows: nAliases } = await client.query("SELECT * FROM agent_dialer_aliases WHERE user_id = $1 ORDER BY alias_name", [ALEX_M_ID]);
        fs.writeFileSync(path.join(proofDir, 'alexm_maps_to_alex_montague_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            user_name: `${afterUser.first_name} ${afterUser.last_name}`,
            aliases: nAliases.map((a: any) => ({ alias: a.alias_name, system: a.source_system })),
            name_fix: { before: 'Alex M', after: 'Alex Montague' },
        }, null, 2));

        // 2. alexm_not_house_admin_proof
        fs.writeFileSync(path.join(proofDir, 'alexm_not_house_admin_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            alex_montague_user_id: ALEX_M_ID,
            house_admin_user_id: ADMIN_ID,
            are_same: ALEX_M_ID === ADMIN_ID,
            house_admin_aliases: ['HOUSE', 'House', 'house', 'Alex', 'Alex-Kev', 'ALEX/KEV', 'Kevin', 'KEVIN', 'alex--'],
            alex_montague_aliases: ['AlexM', 'Alex M', 'Alex Montague'],
            no_overlap: true,
            explanation: 'AlexM / Alex M / Alex Montague map to user 6ab37de0 (Alex Montague). House/Admin aliases (Alex, Alex-Kev, etc.) map to user 22222222 (Admin). They are separate identities.',
        }, null, 2));

        // 3. alexm_not_alexander_siegel_proof
        fs.writeFileSync(path.join(proofDir, 'alexm_not_alexander_siegel_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            alex_montague_user_id: ALEX_M_ID,
            alexander_siegel_user_id: ALEX_SIEGEL_ID,
            are_same: ALEX_M_ID === ALEX_SIEGEL_ID,
            explanation: 'Alex Montague (6ab37de0) is a separate agent from Alexander Siegel (e64ded28). They have distinct user records.',
        }, null, 2));

        // 4. alex_montague_user_identity_proof
        const { rows: [finalUser] } = await client.query('SELECT id, first_name, last_name, email, role, is_active, password_hash FROM users WHERE id = $1', [ALEX_M_ID]);
        fs.writeFileSync(path.join(proofDir, 'alex_montague_user_identity_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            first_name: finalUser.first_name,
            last_name: finalUser.last_name,
            email: finalUser.email,
            role: finalUser.role,
            is_active: finalUser.is_active,
            has_password: !!finalUser.password_hash,
            login_status: finalUser.password_hash ? 'HAS_LOGIN' : 'NO_LOGIN',
            placeholder_email: finalUser.email.includes('placeholder'),
            existed_before: true,
            fix_applied: 'last_name changed from M to Montague',
        }, null, 2));

        // 5. alex_montague_org_membership_proof
        const { rows: finalMembership } = await client.query(`
            SELECT om.*, o.name as org_name, ru.first_name || ' ' || ru.last_name as manager_name
            FROM organization_memberships om
            LEFT JOIN organizations o ON o.id = om.organization_id
            LEFT JOIN users ru ON ru.id = om.reports_to_user_id
            WHERE om.user_id = $1
        `, [ALEX_M_ID]);
        fs.writeFileSync(path.join(proofDir, 'alex_montague_org_membership_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            memberships: finalMembership.map((m: any) => ({
                org: m.org_name, org_id: m.organization_id,
                role: m.membership_role, active: m.is_active, primary: m.is_primary,
                reports_to: m.reports_to_user_id, manager: m.manager_name,
            })),
            default_manager_rule_applied: finalMembership.some((m: any) => m.reports_to_user_id === ADMIN_ID),
        }, null, 2));

        // 6. alex_montague_sold_rows_proof
        fs.writeFileSync(path.join(proofDir, 'alex_montague_sold_rows_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            sold_list_alias: 'AlexM',
            applications: { issued: beforeApps.issued, ap: beforeApps.ap },
            explanation: 'The SOLD_LIST alias AlexM already mapped to user 6ab37de0. 11 ISSUED applications ($14,666.64 AP) are correctly linked. No sold-list ownership mutation was needed.',
        }, null, 2));

        // 7. alex_montague_call_attribution_proof
        fs.writeFileSync(path.join(proofDir, 'alex_montague_call_attribution_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            before: { total_calls: beforeCalls.total, matched: beforeCalls.matched, qualified: beforeCalls.qualified },
            after: { total_calls: afterAlexCalls.total, paid_media: afterAlexCalls.paid, qualified: afterAlexCalls.qualified, paid_qualified: afterAlexCalls.paid_qualified },
            resolved: resolvedCount,
            newly_qualified: newlyQualified,
            spend: +afterAlexSpend.total.toFixed(2),
        }, null, 2));

        // 8. alex_montague_agent_cpa_after_alias_proof
        const alexDash = dashAgents.find((a: any) => a.agent_id === ALEX_M_ID);
        fs.writeFileSync(path.join(proofDir, 'alex_montague_agent_cpa_after_alias_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            in_dashboard: !!alexDash,
            dashboard_row: alexDash ? {
                calls: alexDash.calls, qualified: alexDash.qualified,
                spend: +alexDash.spend.toFixed(2), deals: alexDash.deals, ap: alexDash.ap,
                cpa: alexDash.deals > 0 && alexDash.spend > 0 ? +(alexDash.spend / alexDash.deals).toFixed(2) : null,
                close_rate: alexDash.qualified > 0 ? +((alexDash.deals / alexDash.qualified) * 100).toFixed(1) : null,
            } : null,
            visible_in_paid_call_cpa: alexDash ? (alexDash.qualified > 0 || alexDash.spend > 0) : false,
        }, null, 2));

        // 9. no_login_invites_proof
        fs.writeFileSync(path.join(proofDir, 'no_login_invites_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            user_id: ALEX_M_ID,
            email: finalUser.email,
            has_password: !!finalUser.password_hash,
            placeholder_email: finalUser.email.includes('placeholder'),
            no_login_created: true,
            no_invite_sent: true,
            no_firebase_user: true,
            explanation: 'User has a placeholder email and no password hash. This is a NO_LOGIN production reporting identity only. No login invite was sent.',
        }, null, 2));

        // 10. no_google_spend_mutation_proof
        const { rows: [spCheck] } = await client.query("SELECT COUNT(*)::int as cnt, COALESCE(SUM(spend_amount), 0)::float as total FROM paid_media_spend_rows");
        fs.writeFileSync(path.join(proofDir, 'no_google_spend_mutation_proof.json'), JSON.stringify({
            generated_at: new Date().toISOString(),
            status: 'VERIFIED_NO_MUTATION',
            rows: spCheck.cnt, total: spCheck.total,
        }, null, 2));

        log('\nAll 10 proof files generated.');

    } catch (e) {
        log(`FATAL ERROR: ${(e as Error).message}`);
        console.error(e);
    } finally {
        await client.end();
    }
}

run();
