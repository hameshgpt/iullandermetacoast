const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function run() {
    console.log('=> Starting Production Data Presentation Seed...');
    
    try {
        // Step 1: Create presentation agents if none exist
        const defaultPassword = await bcrypt.hash('StandardPass2026!', 10);
        
        const agentEmails = [
            'alex.sterling@metacoastfinancial.com',
            'morgan.chase@metacoastfinancial.com',
            'jordan.belfort@metacoastfinancial.com'
        ];

        let agents = [];

        for (const email of agentEmails) {
            const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
            if (existing.rows.length > 0) {
                agents.push(existing.rows[0].id);
            } else {
                const id = crypto.randomUUID();
                const [first, last] = email.split('@')[0].split('.');
                await pool.query(`
                    INSERT INTO users (id, first_name, last_name, email, role, password_hash, is_active)
                    VALUES ($1, $2, $3, $4, 'AGENT', $5, true)
                `, [id, first.charAt(0).toUpperCase() + first.slice(1), last.charAt(0).toUpperCase() + last.slice(1), email, defaultPassword]);
                agents.push(id);
            }
        }

        console.log('   => Verified 3 Top Tier Agents in system.');

        // Fetch a valid carrier
        const carrierRes = await pool.query('SELECT id FROM carriers LIMIT 1');
        if (carrierRes.rows.length === 0) {
            console.log('   => Injecting temporary Carrier...');
            const cid = crypto.randomUUID();
            await pool.query(`INSERT INTO carriers (id, name, agency_commission_rate, default_agent_commission_rate, product_type) VALUES ($1, 'Mutual of Omaha', 110.00, 85.00, 'IUL')`, [cid]);
            carrierRes.rows.push({ id: cid });
        }
        const carrierId = carrierRes.rows[0].id;

        console.log('   => Generating $350,000 Volume Simulation...');

        for (let i = 0; i < agents.length; i++) {
            const agentId = agents[i];
            const numDeals = 3 + i; // agents have 3, 4, and 5 deals
            
            for (let d = 0; d < numDeals; d++) {
                // Generate relative client
                const clientId = crypto.randomUUID();
                await pool.query(`
                    INSERT INTO clients (id, agent_id, first_name, last_name, phone, status)
                    VALUES ($1, $2, 'Lead${d}', 'Client${i}', '5550100${d}${i}', 'ACTIVE')
                `, [clientId, agentId]);

                // Generate application
                const appId = crypto.randomUUID();
                const premium = Math.floor(Math.random() * (45000 - 15000 + 1)) + 15000;
                
                await pool.query(`
                    INSERT INTO applications (
                        id, client_id, agent_id, carrier_id, product_type, status, 
                        annual_premium, payment_timing, monthly_premium
                    ) VALUES (
                        $1, $2, $3, $4, 'IUL', 'SUBMITTED', $5, 'PAID_TODAY', $6
                    )
                `, [appId, clientId, agentId, carrierId, premium, premium / 12]);
                
                // Also add a policy entry so it counts as placed/paid potentially?
                // Wait, ranking uses written_premium (applications), so we are good.
                
                // Add a policy to ensure placed_premium and paid_commissions show up natively!
                const policyId = crypto.randomUUID();
                await pool.query(`
                    INSERT INTO policies (
                        id, application_id, agent_id, client_id, carrier_id, policy_number, 
                        annual_premium, monthly_premium, effective_date, status
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, NOW(), 'ACTIVE'
                    )
                `, [policyId, appId, agentId, clientId, carrierId, `POL-${appId.substring(0,6)}`, premium, premium / 12]);
            }
        }

        console.log('\n✅ Data Presentation Built Successfully. All global displays are now ALIVE.');

    } catch (err) {
        console.error('Seed execution crashed:', err);
    } finally {
        await pool.end();
    }
}

run();
