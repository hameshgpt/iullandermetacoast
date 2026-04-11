require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

async function main() {
    const client = new Client({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await client.connect();
        
        console.log("Connected as owner. Creating least-privilege role...");

        // 1) Create a least-privilege application role
        await client.query(`CREATE ROLE metacoast_app NOLOGIN;`);
        console.log("Created metacoast_app");
        
        // 2) Grant database + schema access
        await client.query(`GRANT CONNECT ON DATABASE neondb TO metacoast_app;`);
        await client.query(`GRANT USAGE ON SCHEMA public TO metacoast_app;`);
        console.log("Granted Schema and Database Usage");

        // 3) Grant only what the app needs on existing tables (SELECT, INSERT only)
        await client.query(`GRANT SELECT, INSERT ON TABLE public.leads TO metacoast_app;`);
        await client.query(`GRANT SELECT, INSERT ON TABLE public.agent_applications TO metacoast_app;`);
        console.log("Granted Table privileges");

        // 4) If either table uses an identity/serial sequence, grant sequence usage 
        await client.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO metacoast_app;`);
        console.log("Granted Sequence usage");

        // 5) Create the actual login user the app will use
        // Create a strong random password
        const crypto = require('crypto');
        const password = crypto.randomBytes(24).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 32);
        
        await client.query(`CREATE ROLE metacoast_app_user WITH LOGIN PASSWORD '${password}';`);
        console.log("Created metacoast_app_user with secure password");

        // 6) Attach the limited role to the login user
        await client.query(`GRANT metacoast_app TO metacoast_app_user;`);
        
        // Log the new connection string format
        const oldUrl = new URL(process.env.POSTGRES_URL);
        oldUrl.username = 'metacoast_app_user';
        oldUrl.password = password;
        
        console.log("\n--- EXECUTED SUCCESSFULLY ---");
        console.log("\nNEW_POSTGRES_URL=" + oldUrl.toString());

    } catch (err) {
        console.error("Migration Error:", err.message);
    } finally {
        await client.end();
    }
}

main();
