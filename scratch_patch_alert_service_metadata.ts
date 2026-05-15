import fs from 'fs';
const file = 'lib/services/book-intelligence-alerts.service.ts';
let code = fs.readFileSync(file, 'utf-8');

const regex = /let table = 'book_value_snapshots';[\s\S]*?if \(sqlColumn\.startsWith\('cohort_'\)\) sqlColumn = sqlColumn\.replace\('cohort_', ''\);\n\s*\}/;

const replacement = `const source = rule.metadata?.source;
                if (source === 'book_snapshot_runs') {
                    continue; // Will be implemented in Phase 39 System Health Pass
                }

                let table = source || 'book_value_snapshots';
                let selectColumns = \\\`scope_type, organization_id, target_user_id, carrier_id, NULL::date as cohort_month\\\`;
                let sqlColumn = metric;
                
                // Fallbacks if metadata wasn't set, though the migration should set it
                if (!source && metric.includes('share')) table = 'book_concentration_snapshots';
                if (!source && metric.includes('cohort')) table = 'book_cohort_snapshots';

                if (table === 'book_concentration_snapshots') {
                    selectColumns = \\\`scope_type, organization_id, NULL::uuid as target_user_id, NULL::uuid as carrier_id, NULL::date as cohort_month\\\`;
                } else if (table === 'book_cohort_snapshots') {
                    selectColumns = \\\`scope_type, organization_id, target_user_id, carrier_id, cohort_month\\\`;
                    if (sqlColumn.startsWith('cohort_')) sqlColumn = sqlColumn.replace('cohort_', '');
                }`;

code = code.replace(regex, replacement.replace(/\\`/g, '`'));

fs.writeFileSync(file, code);
