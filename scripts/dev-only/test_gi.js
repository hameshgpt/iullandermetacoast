require('dotenv').config({ path: '.env.local' });
const { SignJWT } = require('jose');
const util = require('util');
const exec = util.promisify(require('child_process').exec);

async function encrypt(payload) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function run() {
    const rnd = Date.now().toString().slice(-6);
    const { stdout } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const parts = stdout.trim().split('|');
    const token = await encrypt({ sub: parts[0], role: 'ADMIN', session_version: parseInt(parts[1]||'1', 10) });

    const { stdout: carrierOut } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO carriers (name) VALUES ('Test_GI_${rnd}') RETURNING id"`);
    let carrierId = carrierOut.trim().split('\n')[0].trim();

    const payload = {
            client: { first_name: 'Guaranteed', last_name: 'IssueTest' + rnd, phone: '888-999-' + rnd.slice(-4), state: 'CA', date_of_birth: '1980-08-08' },
            application: { carrier_id: carrierId, product_type: 'GUARANTEED_ISSUE', monthly_premium: 55, payment_timing: 'PAID_TODAY' }
    };

    const req = await fetch('http://localhost:3000/api/deals', { 
        method: 'POST', 
        headers: { 'Cookie': 'app_session=' + token, 'Content-Type': 'application/json' }, 
        body: JSON.stringify(payload) 
    });
    
    console.log("REQUEST PAYLOAD:", JSON.stringify(payload, null, 2));
    console.log("RESPONSE STATUS:", req.status);
    const resBody = await req.json();
    console.log("RESPONSE BODY:", JSON.stringify(resBody, null, 2));

    const appId = resBody?.data?.application?.id;
    if(appId) {
        const { stdout: dbData } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, product_type FROM applications WHERE id='${appId}'"`);
        console.log("DB ROW EXTRACTED:", dbData.trim());
    }
}
run().catch(console.error);
