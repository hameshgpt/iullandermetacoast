require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

async function verifySoldIntake() {
    const baseUrl = 'http://localhost:3002';
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });

    console.log('--- TEST 1: PIPELINE SUCCESS ---');
    const plReq = {
        client: { first_name: 'Pipey', last_name: 'Line_Test', phone: '1112223333', state: 'NY', date_of_birth: '1980-01-01' },
        intake_type: 'PIPELINE',
        application: { carrier_id: '11111111-1111-1111-1111-111111111111', product_type: 'TERM', payment_timing: 'PAID_TODAY' }
    };
    console.log(JSON.stringify(plReq, null, 2));
    let res = await fetch(`${baseUrl}/api/test-deals`, { method: 'POST', body: JSON.stringify(plReq) });
    let data = await res.json();
    console.log(`Status: ${res.status}`, data);
    if (res.status === 200) {
        const clientRow = await pool.query(`SELECT id, first_name, last_name FROM clients WHERE id = $1`, [data.data.client.id]);
        const appRow = await pool.query(`SELECT id, intake_type, existing_carrier_name, existing_policy_number FROM applications WHERE client_id = $1`, [data.data.client.id]);
        const policyRow = await pool.query(`SELECT * FROM policies WHERE client_id = $1`, [data.data.client.id]);
        console.log('Client Row:', clientRow.rows);
        console.log('App Row:', appRow.rows);
        console.log('Policy Rows (should be 0):', policyRow.rows);
    }
    
    console.log('\n--- TEST 2: SOLD MISSING PREV CARRIER ---');
    const soldFail1 = {
        client: { first_name: 'Test', last_name: 'Agent', phone: '1234567890', state: 'NY', date_of_birth: '1980-01-01' },
        intake_type: 'SOLD',
        application: { carrier_id: '11111111-1111-1111-1111-111111111111', product_type: 'TERM', payment_timing: 'PAID_TODAY', existing_policy_number: 'POL999' },
        policy: { policy_number: 'P123', effective_date: '2025-01-01' }
    };
    console.log(JSON.stringify(soldFail1, null, 2));
    let resF1 = await fetch(`${baseUrl}/api/test-deals`, { method: 'POST', body: JSON.stringify(soldFail1) });
    console.log(`Status: ${resF1.status}`, await resF1.json());

    console.log('\n--- TEST 3: SOLD MISSING PREV POLICY NUMBER ---');
    const soldFail2 = { ...soldFail1, application: { ...soldFail1.application, existing_carrier_name: 'Old Mutual', existing_policy_number: undefined }};
    console.log(JSON.stringify(soldFail2, null, 2));
    let resF2 = await fetch(`${baseUrl}/api/test-deals`, { method: 'POST', body: JSON.stringify(soldFail2) });
    console.log(`Status: ${resF2.status}`, await resF2.json());

    console.log('\n--- TEST 4: SOLD MISSING EFFECTIVE DATE ---');
    const soldFail3 = { ...soldFail1, policy: { policy_number: 'P123' }, application: { ...soldFail1.application, existing_carrier_name: 'Old M' }};
    console.log(JSON.stringify(soldFail3, null, 2));
    let resF3 = await fetch(`${baseUrl}/api/test-deals`, { method: 'POST', body: JSON.stringify(soldFail3) });
    console.log(`Status: ${resF3.status}`, await resF3.json());

    console.log('\n--- TEST 5: SOLD SUCCESS ---');
    const soldSucc = {
        client: { first_name: 'Sold', last_name: 'Success_Test', phone: '1112224444', state: 'NY', date_of_birth: '1980-01-01' },
        intake_type: 'SOLD',
        application: { carrier_id: '11111111-1111-1111-1111-111111111111', product_type: 'TERM', payment_timing: 'PAID_TODAY', existing_carrier_name: 'Old Mutual', existing_policy_number: 'POL999' },
        policy: { policy_number: 'P123', effective_date: '2025-01-01' }
    };
    console.log(JSON.stringify(soldSucc, null, 2));
    let resS = await fetch(`${baseUrl}/api/test-deals`, { method: 'POST', body: JSON.stringify(soldSucc) });
    let dataS = await resS.json();
    console.log(`Status: ${resS.status}`, dataS);
    if (resS.status === 200) {
        const clientRow = await pool.query(`SELECT id, first_name, last_name FROM clients WHERE id = $1`, [dataS.data.client.id]);
        const appRow = await pool.query(`SELECT id, intake_type, existing_carrier_name, existing_policy_number FROM applications WHERE client_id = $1`, [dataS.data.client.id]);
        const policyRow = await pool.query(`SELECT application_id, client_id, effective_date, status, encrypted_policy_number FROM policies WHERE client_id = $1`, [dataS.data.client.id]);
        console.log('Client Row:', clientRow.rows);
        console.log('App Row:', appRow.rows);
        console.log('Policy Rows:', policyRow.rows);
    }

    pool.end();
}
verifySoldIntake();
