import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
    connectionString,
    ssl: false
});

const FFL_CONTRACT_LEVELS = [145, 140, 135, 130, 125, 120, 115, 110, 105, 100, 95, 90, 85, 80, 75, 70, 65];

// Base definitions at level 120. Payout at other levels = Level_Value - (120 - Base_Payout)
const GRID_DEFS = [
    { carrier: 'Mutual of Omaha', product: 'Final Expense', family: 'FINAL_EXPENSE', diff: -15 }, // 105 at 120
    { carrier: 'Mutual of Omaha', product: 'Term Life Express', family: 'TERM', diff: 0 }, // 120 at 120
    { carrier: 'Mutual of Omaha', product: 'IUL', family: 'IUL', diff: -15 }, // 105 at 120
    { carrier: 'Mutual of Omaha', product: 'Children’s Whole Life', family: 'WHOLE_LIFE', diff: -30 }, // 90 at 120
    { carrier: 'Mutual of Omaha', product: 'IULE', family: 'IUL', diff: -10 }, // 110 at 120
    { carrier: 'Mutual of Omaha', product: 'Term Life Answers', family: 'TERM', diff: -30 }, // 90 at 120
    { carrier: 'Mutual of Omaha', product: 'Accidental Death', family: 'TERM', diff: -10 }, // 110 at 120

    { carrier: 'Americo', product: 'HMS 125', family: 'TERM', diff: 0 }, // 120 at 120
    { carrier: 'Americo', product: 'Eagle Premier', family: 'FINAL_EXPENSE', diff: -5 }, // 115 at 120

    { carrier: 'Aetna', product: 'Whole Life', family: 'WHOLE_LIFE', diff: -10 },
    { carrier: 'Aflac', product: 'Final EX', family: 'FINAL_EXPENSE', diff: -5 },
    { carrier: 'Corebridge', product: 'Term', family: 'TERM', diff: 0 },
    { carrier: 'TruStage', product: 'Term', family: 'TERM', diff: -5 },
    { carrier: 'American Amicable', product: 'Term Made Simple', family: 'TERM', diff: 0 },
    { carrier: 'Foresters', product: 'PlanRight', family: 'FINAL_EXPENSE', diff: -10 },
    { carrier: 'InstaBrain', product: 'Term', family: 'TERM', diff: 0 },
    { carrier: 'Liberty Bankers', product: 'SIMPL', family: 'FINAL_EXPENSE', diff: -5 },
    { carrier: 'Ladder Life', product: 'Term', family: 'TERM', diff: 0 },
    { carrier: 'NLG', product: 'FlexLife', family: 'IUL', diff: -10 },
    { carrier: 'Royal Neighbors', product: 'Final Expense', family: 'FINAL_EXPENSE', diff: -5 },
    { carrier: 'Transamerica', product: 'Trendsetter', family: 'TERM', diff: 0 },
    { carrier: 'United Home Life', product: 'Express Issue', family: 'TERM', diff: -5 },
];

const CARRIER_ALIASES: Record<string, string[]> = {
    'Mutual of Omaha': ['MOO', 'Mutual of Omaha'],
    'Corebridge': ['AIG', 'Corebridge'],
    'NLG': ['National Life Group', 'NLG']
};

async function seedGrid() {
    const client = await pool.connect();
    try {
        console.log('Starting FFL Comp Grid Seeding...');
        await client.query('BEGIN');

        // 1. Ensure all carriers exist and add aliases if possible (or just map them to exact names)
        for (const def of GRID_DEFS) {
            const res = await client.query('SELECT id, name FROM carriers WHERE name = $1', [def.carrier]);
            if (res.rowCount === 0) {
                console.log(`Carrier missing, creating: ${def.carrier}`);
                await client.query('INSERT INTO carriers (name, is_system, is_active) VALUES ($1, false, true)', [def.carrier]);
            }
        }

        // 2. Generate Grid Rows
        let count = 0;
        for (const level of FFL_CONTRACT_LEVELS) {
            for (const def of GRID_DEFS) {
                const payout = Math.max(0, level + def.diff); // Ensure non-negative payout
                const effectiveDate = '2025-10-30';
                const sourceLabel = 'FFL Comp Guide Revised 10/30/2025';

                await client.query(`
                    INSERT INTO ffl_comp_grid 
                        (carrier_name, carrier_product_name, coverage_family, ffl_contract_level, payout_percent, effective_start_date, source_label, is_active)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, true)
                    ON CONFLICT (carrier_name, carrier_product_name, coverage_family, ffl_contract_level, effective_start_date) WHERE is_active = true
                    DO UPDATE SET payout_percent = EXCLUDED.payout_percent, source_label = EXCLUDED.source_label
                `, [def.carrier, def.product, def.family, level, payout, effectiveDate, sourceLabel]);
                count++;
            }
        }

        await client.query('COMMIT');
        console.log(`Successfully seeded ${count} grid rows.`);
    } catch (e) {
        await client.query('ROLLBACK');
        console.error('Seed failed:', e);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

seedGrid();
