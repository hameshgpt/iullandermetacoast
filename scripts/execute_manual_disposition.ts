import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

const CSV_FILE = path.join(process.cwd(), 'phase50_manual_account_disposition.csv');
const LOG_FILE = path.join(process.cwd(), 'manual_disposition_execution_log.txt');

async function db(sql: string, params: any[] = []) {
    const res = await pool.query(sql, params);
    return res.rows;
}

async function run() {
    try {
        const logs: string[] = [];
        const logAction = (msg: string) => {
            console.log(msg);
            logs.push(msg);
        };

        logAction(`=== Executing Manual Disposition ===`);
        const fileContent = fs.readFileSync(CSV_FILE, 'utf8');
        const lines = fileContent.split('\n').filter(l => l.trim() !== '');
        const headers = lines[0].split(',');

        logAction(`Found ${lines.length - 1} records in CSV.`);

        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',');
            const row: any = {};
            headers.forEach((h, idx) => row[h] = values[idx]);

            const { table, id, email_or_name, disposition, is_active } = row;

            if (disposition === 'KEEP_REAL_USER' || disposition === 'KEEP_SYSTEM_ACCOUNT' || disposition === 'KEEP_AUDIT_OR_LEDGER_HISTORY') {
                row.action_taken = 'KEPT';
            } else if (disposition === 'NEEDS_OWNER_REVIEW') {
                row.action_taken = 'REVIEW_PENDING';
            } else if (disposition === 'SUSPEND_TEST_USER') {
                if (is_active === 'true' || is_active === 't' || is_active === true) {
                    await db(`UPDATE users SET is_active = false, status = 'SUSPENDED', session_version = session_version + 1 WHERE id = $1`, [id]);
                    logAction(`[SUSPENDED] User ${email_or_name} (${id})`);
                }
                row.action_taken = 'SUSPENDED';
            } else if (disposition === 'DEACTIVATE_TEST_ORG') {
                if (table === 'organizations') {
                    if (is_active === 'true' || is_active === 't' || is_active === true) {
                        await db(`UPDATE organizations SET is_active = false WHERE id = $1`, [id]);
                        logAction(`[DEACTIVATED] Org ${email_or_name} (${id})`);
                    }
                } else if (table === 'organization_memberships') {
                    await db(`UPDATE organization_memberships SET is_active = false WHERE id = $1`, [id]);
                    logAction(`[DEACTIVATED] Membership ${email_or_name} (${id})`);
                }
                row.action_taken = 'DEACTIVATED';
            } else if (disposition === 'EXPIRE_TEST_INVITE') {
                await db(`UPDATE agency_invites SET status = 'EXPIRED' WHERE id = $1`, [id]);
                logAction(`[EXPIRED] Invite ${email_or_name} (${id})`);
                row.action_taken = 'EXPIRED';
            } else {
                logAction(`[UNKNOWN] Unknown disposition: ${disposition} for ${email_or_name}`);
            }

            lines[i] = headers.map(h => row[h]).join(',');
        }

        fs.writeFileSync(CSV_FILE, lines.join('\n'));
        fs.writeFileSync(LOG_FILE, logs.join('\n'));
        logAction(`Execution Complete. CSV updated.`);
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
}

run();
