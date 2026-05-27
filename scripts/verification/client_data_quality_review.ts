import dotenv from "dotenv";
import { Client } from "pg";
import fs from "fs";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../.env.local") });

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await client.connect();

  try {
    // 1. Missing phone
    const missingPhone = await client.query(
      `SELECT id, first_name, last_name FROM clients WHERE phone IS NULL AND phone_normalized IS NULL`
    );

    // 2. Invalid phone (not 10-digit)
    const invalidPhone = await client.query(
      `SELECT id, first_name, last_name, phone, phone_normalized FROM clients WHERE phone_normalized IS NOT NULL AND LENGTH(REPLACE(phone_normalized, '+1', '')) != 10`
    );

    // 3. Missing email
    const missingEmail = await client.query(
      `SELECT COUNT(*) FROM clients WHERE email IS NULL`
    );

    // 4. Missing state
    const missingState = await client.query(
      `SELECT COUNT(*) FROM clients WHERE state IS NULL`
    );

    // 5. Duplicate phone
    const duplicatePhone = await client.query(
      `SELECT phone_normalized, COUNT(*) as cnt FROM clients WHERE phone_normalized IS NOT NULL GROUP BY phone_normalized HAVING COUNT(*) > 1`
    );

    // 6. Ambiguous agent link
    const ambiguousAgent = await client.query(
      `SELECT c.id, c.first_name, c.last_name FROM clients c WHERE c.assigned_agent_id IS NULL AND c.import_batch_id IS NOT NULL`
    );

    // 7. Sold rows not linked to client
    const soldRowsNotLinked = await client.query(
      `SELECT sir.id, sir.parsed_first_name, sir.parsed_last_name FROM sold_import_rows sir WHERE sir.target_policy_id IS NULL`
    );

    // 8. Commission rows still pending
    const commissionStatus = await client.query(
      `SELECT commission_status, COUNT(*) as cnt FROM policy_commissions WHERE (is_test_data IS NULL OR is_test_data=false) GROUP BY commission_status ORDER BY cnt DESC`
    );

    // Build report object
    const report = {
      generated_at: new Date().toISOString(),
      missing_phone: {
        count: missingPhone.rowCount,
        rows: missingPhone.rows,
      },
      invalid_phone: {
        count: invalidPhone.rowCount,
        rows: invalidPhone.rows,
      },
      missing_email: {
        count: parseInt(missingEmail.rows[0].count, 10),
      },
      missing_state: {
        count: parseInt(missingState.rows[0].count, 10),
      },
      duplicate_phone: {
        groups: duplicatePhone.rowCount,
        rows: duplicatePhone.rows,
      },
      ambiguous_agent_link: {
        count: ambiguousAgent.rowCount,
        rows: ambiguousAgent.rows,
      },
      sold_rows_not_linked: {
        count: soldRowsNotLinked.rowCount,
        rows: soldRowsNotLinked.rows,
      },
      commission_status_distribution: {
        rows: commissionStatus.rows,
      },
    };

    // Save JSON
    const outPath = path.resolve(__dirname, "client_data_quality_review.json");
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`\nResults saved to ${outPath}\n`);

    // Print summary
    const commDistStr = commissionStatus.rows
      .map((r: any) => `${r.commission_status ?? "(null)"}: ${r.cnt}`)
      .join(", ");

    console.log("=== CLIENT DATA QUALITY REVIEW ===");
    console.log(`Clients with missing phone: ${report.missing_phone.count}`);
    console.log(`Clients with invalid phone: ${report.invalid_phone.count}`);
    console.log(
      `Clients with missing email: ${report.missing_email.count} (not in sold sheet CSV)`
    );
    console.log(
      `Clients with missing state: ${report.missing_state.count} (not in sold sheet CSV)`
    );
    console.log(`Duplicate phones: ${report.duplicate_phone.groups} groups`);
    console.log(
      `Unlinked agent: ${report.ambiguous_agent_link.count} clients`
    );
    console.log(`Sold rows not linked: ${report.sold_rows_not_linked.count}`);
    console.log(`Commission status distribution: ${commDistStr}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
