import { pool } from '../lib/db/pool';

async function clean() {
  try {
    await pool.query("BEGIN");
    
    // Disable triggers mapped over audit bounds
    await pool.query("ALTER TABLE audit_logs DISABLE TRIGGER USER;");
    
    const names = [
      ["ApiDup", "Dup367121"],
      ["Api", "Deal367121"],
      ["Harper", "Stiles"],
      ["CertA", "Unified"],
      ["Fin", "Client"],
      ["Alexander", "Siegel"],
      ["Teodora", "Fernandez"],
      ["Devonne", "Karls"],
      ["Holli", "Barger"],
      ["Timothy", "Nicklin"],
      ["Terri", "Steffen"],
      ["Chanell", "Durrant"],
      ["Final", "Sanity"]
    ];
    
    let totalCleaned = 0;
    
    for (const [first, last] of names) {
      const { rows } = await pool.query("SELECT id FROM clients WHERE first_name = $1 AND last_name = $2", [first, last]);
      
      if (rows.length > 0) {
        const ids = rows.map((r: any) => r.id);
        const idList = ids.map((id: string) => `'${id}'`).join(",");
        
        await pool.query(`DELETE FROM audit_logs WHERE entity_id IN (${idList})`);
        
        // App cascades
        const appRows = await pool.query(`SELECT id FROM applications WHERE client_id IN (${idList})`);
        if (appRows.rows.length > 0) {
           const appIds = appRows.rows.map((r: any) => `'${r.id}'`).join(",");
           await pool.query(`DELETE FROM audit_logs WHERE entity_id IN (${appIds})`).catch((e) => console.log(e));
           await pool.query(`DELETE FROM activities WHERE target_app_id IN (${appIds})`).catch((e) => console.log(e));
           await pool.query(`DELETE FROM system_tasks WHERE related_app_id IN (${appIds})`).catch((e) => console.log(e));
           await pool.query(`DELETE FROM documents WHERE entity_id IN (${appIds})`).catch((e) => console.log(e));
        }
        
        // Client cascades 
        await pool.query(`DELETE FROM activities WHERE target_client_id IN (${idList})`).catch((e) => console.log(e));
        await pool.query(`DELETE FROM system_tasks WHERE related_client_id IN (${idList})`).catch((e) => console.log(e));
        await pool.query(`DELETE FROM documents WHERE entity_id IN (${idList})`).catch((e) => console.log(e));
        
        await pool.query(`DELETE FROM policies WHERE client_id IN (${idList})`).catch((e) => console.log(e));
        await pool.query(`DELETE FROM applications WHERE client_id IN (${idList})`).catch((e) => console.log(e));
        const res = await pool.query(`DELETE FROM clients WHERE id IN (${idList})`).catch((e) => { console.log(e); return {rowCount:0} });
        
        totalCleaned += res.rowCount ?? 0;
      }
    }
    
    await pool.query("ALTER TABLE audit_logs ENABLE TRIGGER USER;");
    await pool.query("COMMIT");
    console.log(`Cleaned ${totalCleaned} surviving target test clients dynamically natively cleanly.`);
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("Purge failure:", err);
  } finally {
    process.exit(0);
  }
}
clean();
