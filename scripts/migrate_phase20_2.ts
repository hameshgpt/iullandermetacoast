const { db } = require('../lib/db/vercel-mock');

async function main() {
    console.log("Starting Phase 20.2 Recruiting Migration...");
    const client = await db.connect();
    
    try {
        console.log("Renaming status to stage...");
        await client.query(`ALTER TABLE recruiting_candidates RENAME COLUMN status TO stage;`);
        console.log("Success.");
    } catch(e: any) { 
        console.log("Skipping (already renamed?):", e.message); 
    }
    
    try {
        console.log("Adding last_contacted_at...");
        await client.query(`ALTER TABLE recruiting_candidates ADD COLUMN IF NOT EXISTS last_contacted_at TIMESTAMPTZ;`);
        console.log("Success.");
    } catch(e: any) { 
        console.log("Skipping:", e.message); 
    }

    try {
        console.log("Adding assigned_recruiter_id...");
        await client.query(`ALTER TABLE recruiting_candidates ADD COLUMN IF NOT EXISTS assigned_recruiter_id UUID;`);
        console.log("Success.");
    } catch(e: any) { 
        console.log("Skipping:", e.message); 
    }

    console.log("Adjusting default NEW values...");
    try {
        await client.query(`UPDATE recruiting_candidates SET stage = 'NEW' WHERE stage IS NULL;`);
    } catch(e: any) { console.log(e.message); }

    client.release();
    console.log("Migration complete.");
    process.exit(0);
}

main().catch(console.error);
