const https = require('https');
const domain = "mcfcompanysite.vercel.app";

function fetchOpts(path, method = 'GET', body = null, cookie = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: domain,
            port: 443,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...(cookie ? { 'Cookie': cookie } : {})
            }
        };
        const req = https.request(options, (res) => {
            let chunks = [];
            res.on('data', d => chunks.push(d));
            res.on('end', () => {
                let data = Buffer.concat(chunks).toString();
                let setCookies = res.headers['set-cookie'];
                let newCookieStr = cookie;
                if (setCookies) {
                    newCookieStr = setCookies.map(c => c.split(';')[0]).join('; ');
                }
                try { data = JSON.parse(data); } catch(e){}
                resolve({ status: res.statusCode, data, cookie: newCookieStr });
            });
        });
        req.on('error', e => reject(e));
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function verifyLive() {
    console.log("=== EXECUTING LIVE PRODUCTION TEST ===");

    // 1. Log in as agent & admin
    const loginAgent = await fetchOpts('/api/auth/login', 'POST', { email: 'agent@mcf.local', password: 'password' });
    const agentCookie = loginAgent.cookie;
    const loginAdmin = await fetchOpts('/api/auth/login', 'POST', { email: 'admin@mcf.local', password: 'password' });
    const adminCookie = loginAdmin.cookie;

    // Get Americo Carrier
    const carriersRes = await fetchOpts('/api/public/carriers', 'GET');
    const americo = carriersRes.data.data.find(c => c.name === 'Americo');

    console.log("-----------------------------------------");
    console.log("TEST 1: VALID LIVE POLICY PATH");
    // Agent creates valid deal
    const dealRes = await fetchOpts('/api/deals', 'POST', {
        client: { first_name: 'Valid', last_name: 'Americo', state: 'TX', phone: '5551112222', date_of_birth: '1980-01-01' },
        application: {
            carrier_id: americo.id,
            product_type: 'FINAL_EXPENSE',
            face_amount: 25000,
            monthly_premium: 80,
            product_variant: 'STANDARD',
            payment_timing: 'PAID_TODAY'
        }
    }, agentCookie);
    
    const app1Id = dealRes.data?.data?.application?.id;
    if (!app1Id) { console.log("Failed to create deal 1", dealRes.data); return false; }
    
    // Admin issues policy
    const createPolRes = await fetchOpts('/api/policies', 'POST', {
         application_id: app1Id,
         policy_number: 'TEST-AMERICO-VALID-' + Math.floor(Math.random()*100000),
         status: 'IN_FORCE',
         effective_date: '2026-03-28'
    }, adminCookie);
    
    const policy1Id = createPolRes.data?.data?.id;
    if(createPolRes.status !== 201) { 
         // If we get 500 error about EXPECTED enum, then Vercel is not done deploying yet.
         console.log(createPolRes.data); 
         if (JSON.stringify(createPolRes.data).includes("invalid input value for enum commission_status")) {
             return false; // Still building!
         }
    }

    // Admin retrieves policy
    const pol1Check = await fetchOpts(`/api/policies/${policy1Id}`, 'GET', null, adminCookie);
    const comp1 = pol1Check.data?.data?.commission;
    console.log(`comp_status:`, comp1?.comp_status || 'MISSING');
    console.log(`matched_schedule_id:`, comp1?.matched_schedule_id ? 'POPULATED' : 'MISSING');
    console.log(`agent_commission_amount:`, comp1?.agent_commission_amount || 'MISSING');
    console.log(`agency_gross_commission:`, comp1?.agency_gross_commission || 'MISSING');
    console.log(`agency_net_override_spread:`, comp1?.agency_net_override_spread || 'MISSING');


    console.log("\n-----------------------------------------");
    console.log("TEST 2: REAL NEEDS_REVIEW TRIGGER");
    // Agent creates mismatched deal (TERM)
    const dealRes2 = await fetchOpts('/api/deals', 'POST', {
        client: { first_name: 'Invalid', last_name: 'Term', state: 'TX', phone: '5551113333', date_of_birth: '1980-01-01' },
        application: {
            carrier_id: americo.id,
            product_type: 'TERM', 
            term_years: 10,
            face_amount: 25000,
            monthly_premium: 80,
            payment_timing: 'PAID_TODAY'
        }
    }, agentCookie);
    const app2Id = dealRes2.data?.data?.application?.id;

    // Admin issues policy
    const createPol2Res = await fetchOpts('/api/policies', 'POST', {
         application_id: app2Id,
         policy_number: 'TEST-AMERICO-INVALID-' + Math.floor(Math.random()*100000),
         status: 'IN_FORCE',
         effective_date: '2026-03-28'
    }, adminCookie);
    
    const policy2Id = createPol2Res.data?.data?.id;

    const pol2Check = await fetchOpts(`/api/policies/${policy2Id}`, 'GET', null, adminCookie);
    const comp2 = pol2Check.data?.data?.commission;
    console.log(`comp_status:`, comp2?.comp_status || 'MISSING');

    // Check Dashboard Queue Count
    const adminQueue = await fetchOpts('/api/dashboards?range=YTD', 'GET', null, adminCookie);
    console.log(`dashboard queue NEEDS_REVIEW count:`, adminQueue.data?.data?.kpi_summary?.needs_review_commissions);

    console.log("\n-----------------------------------------");
    console.log("TEST 3: LOCKED POLICY MUTATION");
    // Agent tries to patch the placed policy
    const lockMute = await fetchOpts(`/api/policies/${policy1Id}`, 'PATCH', { monthly_premium: 900 }, agentCookie);
    console.log(`HTTP Response: ${lockMute.status}`);

    return true; // Success!
}

async function loop() {
   while (true) {
       console.log("\n---- Checking API for completion... ----");
       const res = await verifyLive();
       if (res) break;
       await new Promise(r => setTimeout(r, 10000));
   }
}
loop();
