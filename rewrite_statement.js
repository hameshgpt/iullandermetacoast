const fs = require('fs');

let content = fs.readFileSync('app/api/admin/agencies/[id]/statements/generate/route.ts', 'utf8');

// We want to replace the sections:
// 1. Fetch Agent Payout Percent -> Add IN ('MANAGER', 'AGENT')
const agentLookupRegex = /SELECT payout_percent[\s\n]+FROM organization_user_comp_rules[\s\n]+WHERE organization_id = \$1 AND user_id = \$2 AND product_type = \$3[\s\n]+AND carrier_id = \$4[\s\n]+AND carrier_product_name = \$6[\s\n]+AND payout_role = 'AGENT'[\s\n]+AND daterange\(effective_start_date, COALESCE\(effective_end_date, 'infinity'\), '\[\)'\) @> \$5::date[\s\n]+ORDER BY effective_start_date DESC[\s\n]+LIMIT 1/s;

const newAgentLookup = `SELECT payout_percent
                    FROM organization_user_comp_rules
                    WHERE organization_id = $1 AND user_id = $2 AND product_type = $3
                    AND carrier_id = $4
                    AND carrier_product_name = $6
                    AND payout_role IN ('MANAGER', 'AGENT')
                    AND daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') @> $5::date
                    ORDER BY effective_start_date DESC, CASE WHEN payout_role = 'MANAGER' THEN 1 ELSE 2 END ASC
                    LIMIT 1`;

// 2. Fetch Manager Override -> change to MANAGER_OVERRIDE
const managerLookupRegex = /SELECT payout_percent[\s\n]+FROM organization_user_comp_rules[\s\n]+WHERE organization_id = \$1 AND user_id = \$2 AND product_type = \$3[\s\n]+AND carrier_id = \$4[\s\n]+AND carrier_product_name = \$6[\s\n]+AND payout_role IN \('MANAGER', 'AGENT'\) -- Manager's own effective payout rule[\s\n]+AND daterange\(effective_start_date, COALESCE\(effective_end_date, 'infinity'\), '\[\)'\) @> \$5::date[\s\n]+ORDER BY effective_start_date DESC, CASE WHEN payout_role = 'MANAGER' THEN 1 ELSE 2 END ASC[\s\n]+LIMIT 1/s;

const newManagerLookup = `SELECT payout_percent
                        FROM organization_user_comp_rules
                        WHERE organization_id = $1 AND user_id = $2 AND product_type = $3
                        AND carrier_id = $4
                        AND carrier_product_name = $6
                        AND payout_role = 'MANAGER_OVERRIDE'
                        AND daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') @> $5::date
                        ORDER BY effective_start_date DESC
                        LIMIT 1`;

// 3. Manager Override calculation
const mathRegex = /let managerOverride = 0;[\s\n]+if \(hasManagerRule && managerOverridePercent > agentPayoutPercent\) {[\s\n]+managerOverride = round2\(premium \* \(\(managerOverridePercent - agentPayoutPercent\) \/ 100\) \* advanceFactor\);[\s\n]+} else {[\s\n]+managerOverridePercent = 0; \/\/ If they don't beat the producer, they don't get an override on this policy[\s\n]+}/s;

const newMath = `let managerOverride = 0;
                if (hasManagerRule && managerOverridePercent > 0) {
                    managerOverride = round2(premium * (managerOverridePercent / 100) * advanceFactor);
                } else {
                    managerOverridePercent = 0;
                }`;


content = content.replace(agentLookupRegex, newAgentLookup);
content = content.replace(managerLookupRegex, newManagerLookup);
content = content.replace(mathRegex, newMath);

fs.writeFileSync('app/api/admin/agencies/[id]/statements/generate/route.ts', content, 'utf8');
console.log('Successfully rewrote statement generator');
