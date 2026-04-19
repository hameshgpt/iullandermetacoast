import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const KEEP_LIST_EMAILS = [
    // Add real demo accounts here if specified. The user didn't specify any yet, so leaving blank to evaluate everything.
    'alex@metacoastfinancial.com' // Ensure the main admin is safe
];

const KEEP_LIST_IDS = new Set<string>([]);

async function runPurge(dryRun: boolean = true) {
    const DB_URL = process.env.DATABASE_URL || '';
    const pool = new Pool({ connectionString: DB_URL, ssl: DB_URL.includes('neon') ? { rejectUnauthorized: false } : false });
    const client = await pool.connect();

    console.log(`\n===========================================`);
    console.log(`TEST DATA PURGE: ${dryRun ? 'DRY RUN (NO DATA WILL BE DELETED)' : 'EXECUTION PHASE'}`);
    console.log(`===========================================\n`);

    try {
        await client.query('BEGIN');

        const report: any = {
            users: [],
            clients: [],
            leads: [],
            carriers: [],
            applications: [],
            policies: [],
            contact_attempts: [],
            policy_commissions: [],
            documents: [],
            tasks: [],
            notes: [],
            activities: [],
            audit_logs: [],
            system_notifications: []
        };

        // 1. Identify Provenance: Known Test Users
        // We know tests run under *@test.com, admin@mcf.local, recruiter@mcf.local
        const { rows: testUsers } = await client.query(`
            SELECT id, email, first_name, last_name, role 
            FROM users 
            WHERE (email LIKE '%@test.com' OR email IN ('admin@mcf.local', 'recruiter@mcf.local') OR email LIKE '%@test')
              AND email NOT IN (SELECT unnest($1::text[]))
        `, [KEEP_LIST_EMAILS]);
        
        const userIds = testUsers.map(u => u.id).filter(id => !KEEP_LIST_IDS.has(id));
        report.users = testUsers;

        // 2. Identify Test Carriers
        const { rows: testCarriers } = await client.query(`
            SELECT id, name FROM carriers WHERE name LIKE 'Dummy Carrier %'
        `);
        const carrierIds = testCarriers.map(c => c.id).filter(id => !KEEP_LIST_IDS.has(id));
        report.carriers = testCarriers;

        // 3. Identify Clients assigned to these Test Users
        let clientIds: string[] = [];
        if (userIds.length > 0) {
            const { rows: testClients } = await client.query(`
                SELECT id, first_name, last_name FROM clients WHERE assigned_agent_id = ANY($1)
            `, [userIds]);
            clientIds = testClients.map(c => c.id).filter(id => !KEEP_LIST_IDS.has(id));
            report.clients = testClients;
        }

        // 4. Identify Leads assigned to Test Users OR with specific test idempotency_keys
        let leadIds: string[] = [];
        if (userIds.length > 0) {
            const { rows: testLeads } = await client.query(`
                SELECT id, first_name, last_name FROM leads WHERE assigned_agent_id = ANY($1) 
            `, [userIds]);
            leadIds = testLeads.map(l => l.id).filter(id => !KEEP_LIST_IDS.has(id));
            report.leads = testLeads;
        }

        // --- CASCADING DEPENDENCY IDENTIFICATION ---
        const gatherIds = async (query: string, params: any[]) => {
            const { rows } = await client.query(query, params);
            return rows.map(r => r.id);
        };

        let appIds: string[] = [];
        let policyIds: string[] = [];
        
        if (clientIds.length > 0) {
            appIds = await gatherIds(`SELECT id FROM applications WHERE client_id = ANY($1)`, [clientIds]);
            policyIds = await gatherIds(`SELECT id FROM policies WHERE client_id = ANY($1)`, [clientIds]);
        }

        report.applications = appIds;
        report.policies = policyIds;

        // Note: we must also collect entities explicitly matching standard entity tracking
        // like documents, tasks, notes, activities, audit logs.
        const allEntities = [...userIds, ...clientIds, ...leadIds, ...appIds, ...policyIds];

        if (allEntities.length > 0) {
            report.documents = await gatherIds(`SELECT id FROM documents WHERE entity_id = ANY($1) OR uploaded_by_user_id = ANY($2)`, [allEntities, userIds.length > 0 ? userIds : [null]]);
            report.notes = await gatherIds(`SELECT id FROM notes WHERE entity_id = ANY($1) OR author_user_id = ANY($2)`, [allEntities, userIds.length > 0 ? userIds : [null]]);
            report.tasks = await gatherIds(`SELECT id FROM tasks WHERE related_entity_id = ANY($1) OR assigned_to_user_id = ANY($2) OR created_by_user_id = ANY($2)`, [allEntities, userIds.length > 0 ? userIds : [null]]);
            report.activities = await gatherIds(`SELECT id FROM activities WHERE entity_id = ANY($1) OR user_id = ANY($2)`, [allEntities, userIds.length > 0 ? userIds : [null]]);
            report.audit_logs = await gatherIds(`SELECT id FROM audit_logs WHERE entity_id = ANY($1) OR user_id = ANY($2)`, [allEntities, userIds.length > 0 ? userIds : [null]]);
        }

        if (policyIds.length > 0) {
            report.policy_commissions = await gatherIds(`SELECT id FROM policy_commissions WHERE policy_id = ANY($1) OR agent_id = ANY($2)`, [policyIds, userIds.length > 0 ? userIds : [null]]);
        }
        
        if (clientIds.length > 0) {
            report.contact_attempts = await gatherIds(`SELECT id FROM contact_attempts WHERE client_id = ANY($1)`, [clientIds]);
        }

        if (userIds.length > 0) {
            report.system_notifications = await gatherIds(`SELECT id FROM system_notifications WHERE user_id = ANY($1)`, [userIds]);
        }

        // --- PRINT INVENTORY ---
        console.log(`\n[DRY RUN INVENTORY] Targets identified based on provenance (Test Emails -> Associated Clients -> Applications -> etc):\n`);
        console.log(`- Users: ${report.users.length}`);
        console.log(`- Carriers: ${report.carriers.length}`);
        console.log(`- Clients: ${report.clients.length}`);
        console.log(`- Leads: ${report.leads.length}`);
        console.log(`- Applications: ${report.applications.length}`);
        console.log(`- Policies: ${report.policies.length}`);
        console.log(`- Policy Commissions: ${report.policy_commissions.length}`);
        console.log(`- Contact Attempts: ${report.contact_attempts.length}`);
        console.log(`- Documents: ${report.documents.length}`);
        console.log(`- Tasks: ${report.tasks.length}`);
        console.log(`- Notes: ${report.notes.length}`);
        console.log(`- Activities: ${report.activities.length}`);
        console.log(`- Audit Logs: ${report.audit_logs.length}`);
        console.log(`- System Notifications: ${report.system_notifications.length}`);

        if (dryRun) {
            console.log(`\nRolling back transaction entirely. Check 'purge_report.json' locally.`);
            require('fs').writeFileSync('purge_report.json', JSON.stringify(report, null, 2));
            await client.query('ROLLBACK');
        } else {
            console.log(`\nExecuting DELETIONS...`);
            
            // Execute from bottom up
            async function del(table: string, ids: string[]) {
                if(ids.length === 0) return;
                const { rowCount } = await client.query(`DELETE FROM ${table} WHERE id = ANY($1)`, [ids]);
                console.log(`Deleted ${rowCount} from ${table}`);
            }

            await del('audit_logs', report.audit_logs);
            await del('activities', report.activities);
            await del('system_notifications', report.system_notifications);
            await del('notes', report.notes);
            await del('tasks', report.tasks);
            await del('documents', report.documents);
            await del('contact_attempts', report.contact_attempts);
            await del('policy_commissions', report.policy_commissions);
            
            await del('policies', report.policies);
            await del('applications', report.applications);
            await del('leads', report.leads);
            await del('clients', report.clients.map((c:any) => c.id));
            await del('users', report.users.map((c:any) => c.id));
            await del('carriers', report.carriers.map((c:any) => c.id));

            console.log(`\nCommiting transaction...`);
            await client.query('COMMIT');
        }

    } catch (e) {
        await client.query('ROLLBACK');
        console.error("Transaction failed and was rolled back:", e);
    } finally {
        client.release();
        pool.end();
    }
}

runPurge(true); // Dry run forced by default here
