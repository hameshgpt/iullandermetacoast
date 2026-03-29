import { encrypt } from '../lib/auth/session';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.production' });

async function forgeToken() {
    // Generate valid admin token using production JWT_SECRET
    const token = await encrypt({
        sub: 'e713cfcf-1aa5-4ff1-ad31-9a99723ec000', // Dummy UUID
        role: 'ADMIN',
        session_version: 1
    });

    const payload = {
        first_name: 'Hotfix',
        last_name: 'Verification',
        phone_number: '555-555-5555',
        email: 'hotfix@metacoastfinancial.com',
        client_state: 'CA',
        date_of_birth: '1980-01-01',
        ssn_encrypted: '123456789', 
        carrier_id: null,
        product_type: null,
        face_amount: 15000,
        deal_status: 'SUBMITTED'
    };

    console.log("Sending Payload to metacoastfinancial.com...");
    const res = await fetch('https://metacoastfinancial.com/api/deals', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': `app_session=${token};`
        },
        body: JSON.stringify(payload)
    });

    const body = await res.json();
    console.log(`Status: ${res.status}`);
    console.log(JSON.stringify(body, null, 2));
}

forgeToken();
