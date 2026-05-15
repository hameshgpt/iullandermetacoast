import fs from 'fs';
let code = fs.readFileSync('scratch_verify_phase38_alerts.ts', 'utf8');

const regex = /SELECT u1.id as manager_id, u1.organization_id, u2.id as agent_id, u3.id as other_agent_id[\s\S]*?LIMIT 1/m;
const replacement = `SELECT u1.id as manager_id, om1.organization_id, u2.id as agent_id, u3.id as other_agent_id
        FROM users u1
        JOIN organization_memberships om1 ON om1.user_id = u1.id AND om1.is_primary = true
        JOIN organization_memberships om2 ON om2.reports_to_user_id = u1.id
        JOIN users u2 ON u2.id = om2.user_id
        JOIN organization_memberships om3 ON om3.organization_id = om1.organization_id AND om3.reports_to_user_id != u1.id AND om3.user_id != u1.id AND om3.user_id != u2.id
        JOIN users u3 ON u3.id = om3.user_id
        WHERE u1.role = 'MANAGER'
        LIMIT 1`;

code = code.replace(regex, replacement);
fs.writeFileSync('scratch_verify_phase38_alerts.ts', code);
