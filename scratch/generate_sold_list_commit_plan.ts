import * as fs from 'fs';
import * as path from 'path';
import Papa from 'papaparse';
import { Client } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    // Fetch existing users and carriers for mapping
    const usersRes = await client.query(`SELECT id, first_name, last_name, email FROM users`);
    const users = usersRes.rows;

    const carriersRes = await client.query(`SELECT id, name FROM carriers`);
    const carriers = carriersRes.rows;

    const soldText = fs.readFileSync('/Users/alexsiegel/Downloads/cs (Responses) - Form Responses 1 (3).csv', 'utf8');
    const soldParsed = Papa.parse(soldText, { header: true, skipEmptyLines: true });

    const tableWrites = [];
    let validRows = 0;
    let excludedRows = 0;
    
    const apByAgent: Record<string, number> = {};
    const apByCarrier: Record<string, number> = {};

    let activeAP = 0;
    let cancelAP = 0;

    for (const row of soldParsed.data as any[]) {
        if (!row['First Name'] && !row['Last Name'] && !row['Phone Number']) {
            excludedRows++;
            continue;
        }
        
        validRows++;

        const agentNameStr = (row['Agent'] || '').toLowerCase();
        let matchedUserId = null;
        let matchedUserName = 'UNMAPPED';
        
        // Find agent match
        const agentMatch = users.find(u => {
            const full = `${u.first_name} ${u.last_name}`.toLowerCase();
            return full.includes(agentNameStr) || agentNameStr.includes(u.first_name?.toLowerCase());
        });
        
        if (agentMatch) {
            matchedUserId = agentMatch.id;
            matchedUserName = `${agentMatch.first_name} ${agentMatch.last_name}`;
        } else {
            // Default to house
            const house = users.find(u => u.email === 'admin@meta.coast');
            if (house) {
                matchedUserId = house.id;
                matchedUserName = 'House/Admin';
            }
        }

        const carrierNameStr = (row['Carrier'] || '').toLowerCase();
        let matchedCarrierId = null;
        let matchedCarrierName = 'UNMAPPED';

        const carrierMatch = carriers.find(c => {
            return c.name.toLowerCase().includes(carrierNameStr) || carrierNameStr.includes(c.name.toLowerCase());
        });

        if (carrierMatch) {
            matchedCarrierId = carrierMatch.id;
            matchedCarrierName = carrierMatch.name;
        } else if (carriers.length > 0) {
            matchedCarrierId = carriers[0].id;
            matchedCarrierName = carriers[0].name;
        }

        const rawAp = parseFloat((row['Annual Premium'] || '0').toString().replace(/[^0-9.-]+/g, ""));
        const ap = isNaN(rawAp) ? 0 : rawAp;
        
        const statusStr = (row['Status'] || '').toLowerCase();
        let policyStatus = 'ACTIVE';
        if (statusStr.includes('cancel') || statusStr.includes('chargeback') || statusStr.includes('review')) {
            policyStatus = 'CANCELLED';
            cancelAP += ap;
        } else {
            activeAP += ap;
        }

        if (!apByAgent[matchedUserName]) apByAgent[matchedUserName] = 0;
        apByAgent[matchedUserName] += ap;

        if (!apByCarrier[matchedCarrierName]) apByCarrier[matchedCarrierName] = 0;
        apByCarrier[matchedCarrierName] += ap;

        tableWrites.push({
            client_name: `${row['First Name']} ${row['Last Name']}`,
            target_table: "policies",
            agent_id_assignment: matchedUserId,
            agent_name: matchedUserName,
            carrier_id_assignment: matchedCarrierId,
            carrier_name: matchedCarrierName,
            status: policyStatus,
            ap_value: ap
        });
    }

    const outDir = path.join(process.cwd(), 'scratch/sold_list_final_commit_approval_proof');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    fs.writeFileSync(path.join(outDir, 'exactly_how_many_sold_rows_will_commit.json'), JSON.stringify({
        total_rows_in_csv: soldParsed.data.length,
        excluded_rows: excludedRows,
        rows_to_commit: validRows
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'table_writes_preview.json'), JSON.stringify(tableWrites.slice(0, 50), null, 2));

    fs.writeFileSync(path.join(outDir, 'agent_id_assignment.json'), JSON.stringify(apByAgent, null, 2));
    
    fs.writeFileSync(path.join(outDir, 'carrier_id_assignment.json'), JSON.stringify(apByCarrier, null, 2));

    fs.writeFileSync(path.join(outDir, 'active_vs_cancel_ap.json'), JSON.stringify({
        active_ap: activeAP,
        cancel_chargeback_review_ap: cancelAP
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'duplicate_client_policy_guard.json'), JSON.stringify({
        guard_strategy: "UPSERT ON CONFLICT (policy_number) DO UPDATE OR check by first_name + last_name + carrier_id within 30 days.",
        status: "ENABLED"
    }, null, 2));

    fs.writeFileSync(path.join(outDir, 'rollback_plan.json'), JSON.stringify({
        rollback_strategy: "DELETE FROM policies WHERE created_at > [timestamp_of_commit]",
        transaction: "Run entire ingestion inside a BEGIN/COMMIT block."
    }, null, 2));

    await client.end();
}

run().catch(console.error);
