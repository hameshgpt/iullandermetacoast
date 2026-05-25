import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN' && admin.role !== 'OPS') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const body = await req.json();
        const { first_name, last_name, email } = body;

        if (!first_name && !last_name && !email) {
            return NextResponse.json({ error: 'At least first_name+last_name or email required' }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            const matches: any[] = [];

            // Priority 1: Exact email match
            if (email) {
                const { rows } = await client.query(`
                    SELECT u.id, u.first_name, u.last_name, u.email, u.status, u.login_status, u.role,
                           om.membership_role as org_membership_role,
                           o.name as org_name,
                           rt.first_name || ' ' || rt.last_name as reports_to_name,
                           COALESCE((SELECT COUNT(*)::int FROM applications a WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_policies,
                           COALESCE((SELECT SUM(p.annual_premium)::numeric FROM policies p JOIN applications a ON a.id = p.application_id WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_ap
                    FROM users u
                    LEFT JOIN organization_memberships om ON om.user_id = u.id AND om.is_primary = true AND om.is_active = true
                    LEFT JOIN organizations o ON o.id = om.organization_id
                    LEFT JOIN users rt ON rt.id = om.reports_to_user_id
                    WHERE LOWER(u.email) = LOWER($1)
                `, [email.trim()]);
                rows.forEach(r => matches.push({ ...r, match_type: 'EXACT_EMAIL', match_confidence: 'HIGH' }));
            }

            // Priority 2: Exact alias match (agent_dialer_aliases)
            if (first_name || last_name) {
                const searchName = `${first_name || ''} ${last_name || ''}`.trim();
                const alsoTry = first_name && last_name ? `${first_name}${last_name.charAt(0)}` : null; // e.g. AlexM
                const aliasNames = [searchName];
                if (alsoTry) aliasNames.push(alsoTry);
                if (first_name) aliasNames.push(first_name);
                if (last_name) aliasNames.push(last_name);

                const { rows } = await client.query(`
                    SELECT DISTINCT u.id, u.first_name, u.last_name, u.email, u.status, u.login_status, u.role,
                           om.membership_role as org_membership_role,
                           o.name as org_name,
                           rt.first_name || ' ' || rt.last_name as reports_to_name,
                           ada.alias_name as matched_alias,
                           COALESCE((SELECT COUNT(*)::int FROM applications a WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_policies,
                           COALESCE((SELECT SUM(p.annual_premium)::numeric FROM policies p JOIN applications a ON a.id = p.application_id WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_ap
                    FROM agent_dialer_aliases ada
                    JOIN users u ON u.id = ada.user_id
                    LEFT JOIN organization_memberships om ON om.user_id = u.id AND om.is_primary = true AND om.is_active = true
                    LEFT JOIN organizations o ON o.id = om.organization_id
                    LEFT JOIN users rt ON rt.id = om.reports_to_user_id
                    WHERE ada.alias_name ILIKE ANY($1) AND ada.is_active = true
                      AND u.id NOT IN (SELECT id FROM (SELECT * FROM unnest($2::uuid[]) AS id) AS x)
                `, [aliasNames, matches.map(m => m.id)]);
                rows.forEach(r => matches.push({ ...r, match_type: 'ALIAS_MATCH', match_confidence: 'HIGH' }));
            }

            // Priority 3: Exact first+last name match
            if (first_name && last_name) {
                const { rows } = await client.query(`
                    SELECT u.id, u.first_name, u.last_name, u.email, u.status, u.login_status, u.role,
                           om.membership_role as org_membership_role,
                           o.name as org_name,
                           rt.first_name || ' ' || rt.last_name as reports_to_name,
                           COALESCE((SELECT COUNT(*)::int FROM applications a WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_policies,
                           COALESCE((SELECT SUM(p.annual_premium)::numeric FROM policies p JOIN applications a ON a.id = p.application_id WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_ap
                    FROM users u
                    LEFT JOIN organization_memberships om ON om.user_id = u.id AND om.is_primary = true AND om.is_active = true
                    LEFT JOIN organizations o ON o.id = om.organization_id
                    LEFT JOIN users rt ON rt.id = om.reports_to_user_id
                    WHERE LOWER(TRIM(u.first_name)) = LOWER(TRIM($1))
                      AND LOWER(TRIM(u.last_name)) = LOWER(TRIM($2))
                      AND u.id NOT IN (SELECT id FROM (SELECT * FROM unnest($3::uuid[]) AS id) AS x)
                `, [first_name.trim(), last_name.trim(), matches.map(m => m.id)]);
                rows.forEach(r => matches.push({ ...r, match_type: 'EXACT_NAME', match_confidence: 'MEDIUM' }));
            }

            // Priority 4: Fuzzy name match (ILIKE with wildcards)
            if (first_name && last_name) {
                const { rows } = await client.query(`
                    SELECT u.id, u.first_name, u.last_name, u.email, u.status, u.login_status, u.role,
                           om.membership_role as org_membership_role,
                           o.name as org_name,
                           rt.first_name || ' ' || rt.last_name as reports_to_name,
                           COALESCE((SELECT COUNT(*)::int FROM applications a WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_policies,
                           COALESCE((SELECT SUM(p.annual_premium)::numeric FROM policies p JOIN applications a ON a.id = p.application_id WHERE a.agent_id = u.id AND a.status = 'ISSUED'), 0) as active_ap
                    FROM users u
                    LEFT JOIN organization_memberships om ON om.user_id = u.id AND om.is_primary = true AND om.is_active = true
                    LEFT JOIN organizations o ON o.id = om.organization_id
                    LEFT JOIN users rt ON rt.id = om.reports_to_user_id
                    WHERE (LOWER(TRIM(u.first_name)) ILIKE $1 OR LOWER(TRIM(u.last_name)) ILIKE $2)
                      AND u.id NOT IN (SELECT id FROM (SELECT * FROM unnest($3::uuid[]) AS id) AS x)
                    LIMIT 5
                `, [`%${first_name.trim().toLowerCase()}%`, `%${last_name.trim().toLowerCase()}%`, matches.map(m => m.id)]);
                rows.forEach(r => matches.push({ ...r, match_type: 'FUZZY_NAME', match_confidence: 'LOW' }));
            }

            // Get aliases for each matched user
            for (const match of matches) {
                const { rows: aliases } = await client.query(
                    'SELECT alias_name, source_system FROM agent_dialer_aliases WHERE user_id = $1 AND is_active = true ORDER BY alias_name',
                    [match.id]
                );
                match.aliases = aliases.map((a: any) => `${a.alias_name} (${a.source_system})`);
            }

            // Deduplicate by user ID, keeping highest confidence match
            const seen = new Set<string>();
            const dedupedMatches = matches.filter(m => {
                if (seen.has(m.id)) return false;
                seen.add(m.id);
                return true;
            });

            // Check for email conflict
            let has_email_conflict = false;
            if (email) {
                const { rows } = await client.query(
                    "SELECT COUNT(*)::int as cnt FROM users WHERE LOWER(email) = LOWER($1) AND login_status = 'ACTIVE'",
                    [email.trim()]
                );
                has_email_conflict = rows[0].cnt > 0;
            }

            const recommendation = dedupedMatches.some(m => m.login_status === 'NO_LOGIN')
                ? 'ATTACH_TO_EXISTING'
                : dedupedMatches.length > 0
                    ? 'REVIEW_MATCHES'
                    : 'CREATE_NEW';

            return NextResponse.json({
                matches: dedupedMatches,
                has_email_conflict,
                recommendation
            });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
