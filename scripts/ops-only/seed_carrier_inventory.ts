import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL!.replace(/^"|"$/g, ''),
    ssl: { rejectUnauthorized: false }
});

const seeds = [
    { carrier: "Pacific Life", did: "8006667980", label: "DID - Pacific Life - 8006667980", url: "https://www.mypolicyhelpdesk.com/pacific-life" },
    { carrier: "Transamerica", did: "8006834948", label: "DID - Transamerica - 8006834948", url: "https://www.mypolicyhelpdesk.com/transamerica" },
    { carrier: "American Income Life", did: "8009390140", label: "DID - American Income Life - 8009390140", url: "https://www.mypolicyhelpdesk.com/american-income-life" },
    { carrier: "Lincoln Heritage", did: "8772335309", label: "DID - Lincoln Heritage - 8772335309", url: "https://www.mypolicyhelpdesk.com/lincoln-heritage" },
    { carrier: "Colonial Penn", did: "8885919416", label: "DID - Colonial Penn - 8885919416", url: "https://www.mypolicyhelpdesk.com/colonial-penn" },
    { carrier: "Globe Life", did: "8885981369", label: "DID - Globe Life - 8885981369", url: "https://www.mypolicyhelpdesk.com/globe-life" },
    { carrier: "Liberty Bankers", did: "8886012356", label: "DID - Liberty Bankers - 8886012356", url: "https://www.mypolicyhelpdesk.com/liberty-bankers" },
    { carrier: "Bankers Life", did: "8886091086", label: "DID - Bankers Life - 8886091086", url: "https://www.mypolicyhelpdesk.com/bankers-life" },
    { carrier: "Foresters", did: "8886123090", label: "DID - Foresters - 8886123090", url: "https://www.mypolicyhelpdesk.com/foresters" },
    { carrier: "Primerica", did: "8886123187", label: "DID - Primerica - 8886123187", url: "https://www.mypolicyhelpdesk.com/primerica" },
    { carrier: "American General / AIG", did: "8886165761", label: "DID - American General AIG - 8886165761", url: "https://www.mypolicyhelpdesk.com/american-general" },
    { carrier: "TruStage", did: "8773161953", label: "DID - TruStage - 8773161953", url: "https://www.mypolicyhelpdesk.com/trustage" },
    { carrier: "American Amicable", did: "8889847005", label: "DID - American Amicable - 8889847005", url: "https://www.mypolicyhelpdesk.com/american-amicable" }
];

async function seed() {
    for (const s of seeds) {
        const normalized = s.did.replace(/[\s\-\(\)\+]/g, '');
        const e164 = normalized.length === 10 ? '+1' + normalized : '+' + normalized;
        const domain = new URL(s.url).hostname;
        const path = new URL(s.url).pathname;

        await pool.query(`
            INSERT INTO carrier_did_inventory 
            (carrier_name, did_number, did_number_normalized, did_number_e164, did_label, landing_url, landing_domain, landing_path)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [s.carrier, s.did, normalized, e164, s.label, s.url, domain, path]);
    }
    console.log('Seeded carrier_did_inventory');
    await pool.end();
}

seed().catch(console.error);
