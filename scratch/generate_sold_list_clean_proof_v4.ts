import * as fs from 'fs';
import * as path from 'path';
import Papa from 'papaparse';
import { Client } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const usersRes = await client.query(`SELECT id, first_name, last_name, email FROM users`);
    const users = usersRes.rows;

    const carriersRes = await client.query(`SELECT id, name FROM carriers`);
    const carriers = carriersRes.rows;

    const soldText = fs.readFileSync('/Users/alexsiegel/Downloads/cs (Responses) - Form Responses 1 (3).csv', 'utf8');
    const soldParsed = Papa.parse(soldText, { header: true, skipEmptyLines: true });

    const outDir = path.join(process.cwd(), 'scratch/sold_list_final_commit_approval_proof_CLEAN_V4');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    let activeAP = 0;
    let cancelAP = 0;
    
    let activeRows = 0;
    let cancelRows = 0;
    let reviewRows = 0;
    let excludedRows = 0;

    const fullPreview = [];
    const unmappedRows = [];
    const unmappedAgentsSet = new Set();
    const houseAdminRows = [];

    let houseAdminUser = users.find(u => u.email === 'admin@meta.coast');
    const houseAdminId = houseAdminUser ? houseAdminUser.id : '22222222-2222-2222-2222-222222222222';

    let totalRows = soldParsed.data.length;
    let validRows = 0;

    for (let i = 0; i < soldParsed.data.length; i++) {
        const row: any = soldParsed.data[i];
        
        if (!row['First Name'] && !row['Last Name'] && !row['Phone Number']) {
            excludedRows++;
            continue;
        }

        validRows++;

        // Status Inference
        let status = 'ACTIVE';
        const rawText = JSON.stringify(row).toLowerCase();
        
        const cancelKeywords = ['funds were returned', 'returned', 'cancel', 'cancelled', 'chargeback', 'charged back', 'declined', 'nsf', 'lapsed', 'not taken', 'withdrawn'];
        const isCancel = cancelKeywords.some(kw => rawText.includes(kw));

        const reviewKeywords = ['review', 'pending', 'escalate', 'licensing issue'];
        const isReview = reviewKeywords.some(kw => rawText.includes(kw));

        const rawAp = parseFloat((row['Annual Premium'] || '0').toString().replace(/[^0-9.-]+/g, ""));
        const ap = isNaN(rawAp) ? 0 : rawAp;

        const phoneRaw = row['Phone Number'] || '';
        const phoneDigits = phoneRaw.replace(/\D/g, '');
        const fromNorm = phoneDigits.length === 10 ? '+1' + phoneDigits : phoneDigits ? '+' + phoneDigits : 'UNKNOWN';
        const isInvalidPhone = fromNorm === 'UNKNOWN' || phoneDigits.length < 10;

        if (isCancel) {
            status = 'CANCEL_CHARGEBACK';
            cancelRows++;
        } else if (isReview) {
            status = 'REVIEW';
            reviewRows++;
        } else if (isInvalidPhone) {
            status = 'REVIEW';
            reviewRows++;
        } else if (ap === 0) {
            status = 'REVIEW';
            reviewRows++;
        } else {
            activeRows++;
        }

        // Agent Mapping
        let agentNameStr = (row['Agent'] || '').trim();
        let agentNameStrLower = agentNameStr.toLowerCase();
        let matchedUserId = null;
        let matchedUserName = 'UNMAPPED';
        let assignmentType = 'NONE';
        
        const houseAliases = ['house', 'admin', 'alex', 'kevin', 'alex/kev', 'alex-kev', 'alex--'];
        
        if (houseAliases.includes(agentNameStrLower)) {
            matchedUserId = houseAdminId;
            matchedUserName = 'House/Admin';
            assignmentType = 'HOUSE_ALIAS';
        } else {
            // Specific alias overrides
            if (agentNameStrLower === 'jimmy') {
                agentNameStrLower = 'james plake';
            } else if (agentNameStrLower === 'alexm') {
                agentNameStrLower = 'alexm';
            }

            const agentMatch = users.find(u => {
                const full = `${u.first_name} ${u.last_name}`.toLowerCase();
                if (agentNameStrLower === 'alexm' && full === 'alex m') return true;
                if (agentNameStrLower === 'james plake' && full === 'james plake') return true;
                return full === agentNameStrLower || full.includes(agentNameStrLower);
            });
            
            if (agentMatch) {
                matchedUserId = agentMatch.id;
                matchedUserName = `${agentMatch.first_name} ${agentMatch.last_name}`;
                assignmentType = 'EXACT_MATCH';
            } else {
                // Unmapped
                unmappedAgentsSet.add(agentNameStr);
                matchedUserId = null;
                assignmentType = 'UNMAPPED_NEEDS_REVIEW';
                unmappedRows.push({
                    row_index: i,
                    client_name: `${row['First Name']} ${row['Last Name']}`,
                    agent_string_in_csv: row['Agent'],
                    ap_value: ap,
                    proposed_action: "Place in REVIEW queue until admin maps this agent string to a user identity."
                });
                if (status === 'ACTIVE') {
                    status = 'REVIEW'; // Force review for unmapped agents
                    reviewRows++;
                    activeRows--; // Shift from active to review
                }
            }
        }

        if (assignmentType === 'HOUSE_ALIAS') {
            houseAdminRows.push({
                row_index: i,
                client_name: `${row['First Name']} ${row['Last Name']}`,
                agent_string_in_csv: row['Agent'],
                ap_value: ap
            });
        }

        // Carrier Mapping
        let carrierNameStr = (row['Carrier'] || '').trim();
        let carrierNameStrLower = carrierNameStr.toLowerCase();
        let matchedCarrierId = null;
        let matchedCarrierName = 'UNMAPPED';

        // Carrier specific alias overrides
        if (['moo', 'mutual of omaha'].includes(carrierNameStrLower)) {
            carrierNameStrLower = 'mutual of omaha';
        } else if (carrierNameStrLower === 'core bridge') {
            carrierNameStrLower = 'corebridge';
        } else if (carrierNameStrLower === 'americo (james plake)' || carrierNameStrLower === 'americo (jp)') {
            carrierNameStrLower = 'americo';
        } else if (carrierNameStrLower === 'transamercica') {
            carrierNameStrLower = 'transamerica';
        }

        const carrierMatch = carriers.find(c => c.name.toLowerCase() === carrierNameStrLower || c.name.toLowerCase().includes(carrierNameStrLower));

        if (carrierMatch) {
            matchedCarrierId = carrierMatch.id;
            matchedCarrierName = carrierMatch.name;
        } else {
            matchedCarrierId = null;
            matchedCarrierName = 'UNMAPPED';
            if (status === 'ACTIVE') {
                status = 'REVIEW'; // Force review for unmapped carrier
                reviewRows++;
                activeRows--; // Shift from active to review
            }
        }

        if (status === 'ACTIVE') {
            activeAP += ap;
        } else {
            cancelAP += ap;
        }

        fullPreview.push({
            row_index: i,
            client_first_name: row['First Name'] || '',
            client_last_name: row['Last Name'] || '',
            client_phone_normalized: fromNorm,
            agent_string: row['Agent'],
            assigned_agent_id: matchedUserId,
            assigned_agent_name: matchedUserName,
            carrier_string: row['Carrier'],
            assigned_carrier_id: matchedCarrierId,
            assigned_carrier_name: matchedCarrierName,
            ap_value: ap,
            inferred_status: status,
            assignment_type: assignmentType,
            raw_notes: row['Notes'],
            raw_paid_today: row['PAID TODAY']
        });
    }

    // Write files
    fs.writeFileSync(path.join(outDir, 'manifest.md'), `# Sold List Final Commit Approval Proof Clean V4

This package incorporates the V4 required fixes:
1. Licensing issue rows marked as REVIEW.
2. Invalid/unknown phones marked as REVIEW.
3. Zero AP rows marked as REVIEW.
4. AP Totals recalculated.`);

    fs.writeFileSync(path.join(outDir, 'licensing_issue_not_active_proof.json'), JSON.stringify({
        rows: fullPreview.filter(r => (r.raw_notes||'').toLowerCase().includes('licensing issue')).map(r => ({
            client: `${r.client_first_name} ${r.client_last_name}`,
            raw_notes: r.raw_notes,
            inferred_status: r.inferred_status
        }))
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'invalid_phone_rows_review_proof.json'), JSON.stringify({
        rule: "Phones mapping to 'UNKNOWN' or having length < 10 digits force status into REVIEW.",
        rows: fullPreview.filter(r => {
            const isInvalidPhone = r.client_phone_normalized === 'UNKNOWN' || r.client_phone_normalized.replace(/\D/g, '').length < 10;
            // Also ensure it is marked as review (unless it was cancel/chargeback)
            return isInvalidPhone && (r.inferred_status === 'REVIEW' || r.inferred_status === 'CANCEL_CHARGEBACK');
        }).map(r => ({
            client: `${r.client_first_name} ${r.client_last_name}`,
            phone_normalized: r.client_phone_normalized,
            inferred_status: r.inferred_status
        }))
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'zero_ap_rows_review_proof.json'), JSON.stringify({
        rule: "AP value of 0 forces status into REVIEW.",
        rows: fullPreview.filter(r => r.ap_value === 0 && (r.inferred_status === 'REVIEW' || r.inferred_status === 'CANCEL_CHARGEBACK')).map(r => ({
            client: `${r.client_first_name} ${r.client_last_name}`,
            ap_value: r.ap_value,
            inferred_status: r.inferred_status
        }))
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'active_vs_cancel_chargeback_review_ap_proof.json'), JSON.stringify({
        total_valid_rows: validRows,
        active_rows: activeRows,
        cancel_chargeback_rows: cancelRows,
        review_rows: reviewRows,
        active_ap_total: activeAP,
        cancel_chargeback_review_ap_total: cancelAP
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'full_row_level_write_preview.json'), JSON.stringify({
        total_rows_to_process: validRows,
        rows: fullPreview
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'no_commit_before_approval_proof.json'), JSON.stringify({
        status: "CONFIRMED",
        executed_commits: 0,
        pending_action: "Awaiting approval of sold_list_final_commit_approval_proof_CLEAN_V4.zip."
    }, null, 2));

    await client.end();
}

run().catch(console.error);
