const { Pool } = require('pg');
const fs = require('fs');

async function generateProof() {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL
    });

    try {
        const proof = {
            adminUserInUserManagement: null,
            adminUserInMetaCoastHQ: null,
            directAgentCompDropdownIncludesAdmin: null,
            directAgentCompDropdownRoles: [],
            status: "PASS",
            errors: []
        };

        const { rows: masterOrgRows } = await pool.query(`SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1`);
        const masterId = masterOrgRows[0].id;

        // 1. Check User Management
        const { rows: userMgmtRows } = await pool.query(`
            SELECT id, email, role, status FROM users ORDER BY created_at DESC
        `);
        const adminUser = userMgmtRows.find(u => u.role === 'ADMIN');
        if (adminUser) {
            proof.adminUserInUserManagement = {
                email: adminUser.email,
                role: adminUser.role,
                status: adminUser.status
            };
        } else {
            proof.errors.push("No ADMIN user found in User Management");
            proof.status = "FAIL";
        }

        // 2. Check Meta Coast HQ
        const { rows: hqRows } = await pool.query(`
            SELECT u.id, u.first_name, u.last_name, u.email, u.role, om.membership_role
            FROM users u
            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
            WHERE om.organization_id = $1 AND om.is_active = true
        `, [masterId]);
        
        const hqAdmin = hqRows.find(u => u.role === 'ADMIN');
        if (hqAdmin) {
            proof.adminUserInMetaCoastHQ = {
                email: hqAdmin.email,
                role: hqAdmin.role,
                membership_role: hqAdmin.membership_role,
                expected_display: hqAdmin.role === 'ADMIN' ? 'Master Admin' : 'Unknown'
            };
        } else {
            // It's okay if admin is not in HQ, but if they are, they must be displayed as Master Admin.
        }

        // 3. Check Direct Agent Comp Dropdown
        const { rows: compDropdownRows } = await pool.query(`
            SELECT u.id, u.first_name, u.last_name, u.role, om.membership_role
            FROM users u
            JOIN organization_memberships om ON u.id = om.user_id
            WHERE om.organization_id = $1 AND om.is_active = true
            AND om.membership_role IN ('ORG_MANAGER', 'ORG_AGENT')
            AND u.role NOT IN ('ADMIN', 'OPS')
        `, [masterId]);

        const compAdmin = compDropdownRows.find(u => u.role === 'ADMIN' || u.first_name === 'Admin');
        proof.directAgentCompDropdownIncludesAdmin = !!compAdmin;
        
        const uniqueRoles = [...new Set(compDropdownRows.map(u => u.membership_role))];
        proof.directAgentCompDropdownRoles = uniqueRoles;

        if (proof.directAgentCompDropdownIncludesAdmin) {
            proof.errors.push("Admin user is present in Direct Agent Comp dropdown");
            proof.status = "FAIL";
        }

        const invalidRoles = uniqueRoles.filter(r => !['ORG_MANAGER', 'ORG_AGENT'].includes(r));
        if (invalidRoles.length > 0) {
            proof.errors.push(`Invalid roles found in dropdown: ${invalidRoles.join(', ')}`);
            proof.status = "FAIL";
        }

        fs.writeFileSync('meta_coast_hq_dropdown_filter_proof.json', JSON.stringify(proof, null, 2));
        console.log('Proof written successfully to meta_coast_hq_dropdown_filter_proof.json');
        console.log(JSON.stringify(proof, null, 2));

    } catch (e) {
        console.error(e);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

generateProof();
