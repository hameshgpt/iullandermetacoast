/**
 * Call Performance DID Attribution Verification
 * 
 * Proves:
 *  1. DID-level deals sum equals top-card total deals
 *  2. DID-level written AP equals top-card total written AP  
 *  3. DID-level spend sum equals top-card total spend
 *  4. Weighted close rate matches
 *  5. Each carrier/DID with attributed deals shows nonzero deals/AP
 *
 * Usage: npx tsx scripts/verification/verify_did_attribution.ts
 */

import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
import fs from 'fs';

const { Client } = pg;

(async () => {
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();

    // 1. Get the summary (same logic as the API)
    const { rows: [summary] } = await c.query(`
        WITH agent_book AS (
            SELECT agent_id, COUNT(*)::int as deals, COALESCE(SUM(annual_premium),0)::float as ap
            FROM applications WHERE status = 'ISSUED' GROUP BY agent_id
        )
        SELECT 
            COALESCE(SUM(csa.allocated_spend), 0)::float as total_spend,
            COUNT(cf.id)::int as total_calls,
            COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
            (SELECT COUNT(*) FROM applications WHERE status='ISSUED' AND agent_id IN (SELECT DISTINCT agent_id FROM call_facts WHERE agent_id IS NOT NULL))::int as total_sold_deals,
            (SELECT COALESCE(SUM(annual_premium),0)::float FROM applications WHERE status='ISSUED' AND agent_id IN (SELECT DISTINCT agent_id FROM call_facts WHERE agent_id IS NOT NULL)) as total_written_premium
        FROM call_facts cf
        LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
    `);

    const blended_cpa = summary.total_sold_deals > 0 ? summary.total_spend / summary.total_sold_deals : 0;
    const close_rate = summary.qualified_calls > 0 ? summary.total_sold_deals / summary.qualified_calls : 0;

    console.log('═══ SUMMARY (Top Cards) ═══');
    console.log(`  Total Spend:     $${summary.total_spend.toFixed(2)}`);
    console.log(`  Qualified Calls: ${summary.qualified_calls}`);
    console.log(`  Total Deals:     ${summary.total_sold_deals}`);
    console.log(`  Written AP:      $${summary.total_written_premium.toFixed(2)}`);
    console.log(`  CPA:             $${blended_cpa.toFixed(2)}`);
    console.log(`  Close Rate:      ${(close_rate * 100).toFixed(1)}%`);

    // 2. Get the DID-level weighted attribution (same logic as the fixed API)
    const { rows: didRows } = await c.query(`
        WITH agent_book AS (
            SELECT agent_id, COUNT(*)::int as deals, COALESCE(SUM(annual_premium),0)::float as ap
            FROM applications WHERE status = 'ISSUED' GROUP BY agent_id
        ),
        agent_did_qualified AS (
            SELECT agent_id, to_did_normalized,
                   COUNT(*) FILTER (WHERE is_qualified_call = true) as did_qualified,
                   SUM(COUNT(*) FILTER (WHERE is_qualified_call = true)) OVER (PARTITION BY agent_id) as agent_total_qualified
            FROM call_facts
            WHERE agent_id IS NOT NULL AND to_did_normalized IS NOT NULL
            GROUP BY agent_id, to_did_normalized
        ),
        did_weighted_deals AS (
            SELECT adq.to_did_normalized,
                   SUM(CASE WHEN adq.agent_total_qualified > 0
                       THEN ab.deals::float * adq.did_qualified::float / adq.agent_total_qualified::float
                       ELSE 0 END) as weighted_deals,
                   SUM(CASE WHEN adq.agent_total_qualified > 0
                       THEN ab.ap * adq.did_qualified::float / adq.agent_total_qualified::float
                       ELSE 0 END) as weighted_ap
            FROM agent_did_qualified adq
            JOIN agent_book ab ON ab.agent_id = adq.agent_id
            GROUP BY adq.to_did_normalized
        )
        SELECT 
            cf.to_did_normalized as did,
            cf.carrier_name,
            COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
            COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
            COALESCE(dwd.weighted_deals, 0)::float as deals,
            COALESCE(dwd.weighted_ap, 0)::float as ap
        FROM call_facts cf
        LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
        LEFT JOIN did_weighted_deals dwd ON dwd.to_did_normalized = cf.to_did_normalized
        GROUP BY cf.to_did_normalized, cf.carrier_name, dwd.weighted_deals, dwd.weighted_ap
        ORDER BY spend DESC
    `);

    console.log('\n═══ DID ROLLUP ═══');
    let sumDeals = 0, sumAp = 0, sumSpend = 0, sumQual = 0;
    const nonzeroDids: string[] = [];
    const zeroDids: string[] = [];

    for (const row of didRows) {
        const deals = Math.round(parseFloat(row.deals) * 10) / 10;
        const ap = Math.round(parseFloat(row.ap) * 100) / 100;
        const spend = parseFloat(row.spend);
        const qual = parseInt(row.qualified_calls);
        const cpa = deals > 0 ? spend / deals : 0;
        const cr = qual > 0 ? deals / qual : 0;

        console.log(`  ${row.did} ${(row.carrier_name || 'Unknown').padEnd(30)} spend: $${spend.toFixed(2).padStart(10)} qual: ${String(qual).padStart(4)} deals: ${deals.toFixed(1).padStart(5)} AP: $${ap.toFixed(2).padStart(12)} CPA: $${cpa.toFixed(2).padStart(8)} CR: ${(cr * 100).toFixed(1)}%`);

        sumDeals += deals;
        sumAp += ap;
        sumSpend += spend;
        sumQual += qual;

        if (deals > 0) nonzeroDids.push(row.did);
        else zeroDids.push(row.did);
    }

    console.log('\n═══ VERIFICATION ═══');
    const dealsMatch = Math.abs(sumDeals - summary.total_sold_deals) < 0.5;
    const apMatch = Math.abs(sumAp - summary.total_written_premium) < 1;
    const spendMatch = Math.abs(sumSpend - summary.total_spend) < 0.01;
    const didCR = sumQual > 0 ? sumDeals / sumQual : 0;
    const crMatch = Math.abs(didCR - close_rate) < 0.01;

    console.log(`  Deals:      DID sum = ${sumDeals.toFixed(1)}, Summary = ${summary.total_sold_deals} ${dealsMatch ? '✅' : '❌'}`);
    console.log(`  Written AP: DID sum = $${sumAp.toFixed(2)}, Summary = $${summary.total_written_premium.toFixed(2)} ${apMatch ? '✅' : '❌'}`);
    console.log(`  Spend:      DID sum = $${sumSpend.toFixed(2)}, Summary = $${summary.total_spend.toFixed(2)} ${spendMatch ? '✅' : '❌'}`);
    console.log(`  Close Rate: DID weighted = ${(didCR * 100).toFixed(1)}%, Summary = ${(close_rate * 100).toFixed(1)}% ${crMatch ? '✅' : '❌'}`);
    console.log(`  DIDs with deals: ${nonzeroDids.length} nonzero, ${zeroDids.length} zero-deal DIDs`);

    // Check: every DID with nonzero deals should also have nonzero AP
    let allHaveAp = true;
    for (const row of didRows) {
        if (parseFloat(row.deals) > 0.1 && parseFloat(row.ap) <= 0) {
            console.log(`  ❌ DID ${row.did} has deals but $0 AP`);
            allHaveAp = false;
        }
    }
    if (allHaveAp) console.log(`  All nonzero-deal DIDs have nonzero AP ✅`);

    const allPass = dealsMatch && apMatch && spendMatch && crMatch && allHaveAp;
    console.log(`\n  ALL CHECKS: ${allPass ? '✅ PASS' : '❌ FAIL'}`);

    // Save proof
    const proof = {
        ran_at: new Date().toISOString(),
        summary: { total_spend: summary.total_spend, qualified_calls: summary.qualified_calls, total_sold_deals: summary.total_sold_deals, total_written_premium: summary.total_written_premium, cpa: blended_cpa, close_rate },
        did_sums: { deals: sumDeals, ap: sumAp, spend: sumSpend, qualified_calls: sumQual },
        checks: { deals_match: dealsMatch, ap_match: apMatch, spend_match: spendMatch, close_rate_match: crMatch, all_nonzero_have_ap: allHaveAp },
        nonzero_dids: nonzeroDids.length,
        zero_dids: zeroDids.length,
        all_pass: allPass
    };
    fs.mkdirSync('scripts/verification', { recursive: true });
    fs.writeFileSync('scripts/verification/did_attribution_proof.json', JSON.stringify(proof, null, 2));
    console.log('\nProof saved to scripts/verification/did_attribution_proof.json');

    await c.end();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
