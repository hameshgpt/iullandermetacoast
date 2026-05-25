import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { emitSystemEvent } from '@/lib/services/event.service';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

const ADMIN_HOUSE_ID = '22222222-2222-2222-2222-222222222222';

type AgentInput = {
    first_name: string;
    last_name: string;
    email?: string;
    role?: string;
    manager_user_id?: string;
    send_invite?: boolean;
    aliases?: string[];
};

type MatchResult = {
    input: AgentInput;
    action: 'UPGRADE_EXISTING' | 'CREATE_NEW' | 'SKIP_CONFLICT' | 'AMBIGUOUS_REVIEW';
    matched_user_id: string | null;
    matched_user_name: string | null;
    match_type: string | null;
    existing_data: {
        policies: number;
        ap: number;
        calls: number;
        aliases: string[];
        org: string | null;
        login_status: string;
    } | null;
    will_send_invite: boolean;
    warnings: string[];
    executed?: boolean;
    result_user_id?: string;
    invite_url?: string;
};

export async function POST(req: Request) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Only Admins can bulk onboard agents' }, { status: 403 });
        }

        const body = await req.json();
        const { preview, agents } = body as { preview: boolean; agents: AgentInput[] };

        if (!agents || !Array.isArray(agents) || agents.length === 0) {
            return NextResponse.json({ error: 'agents array is required and must not be empty' }, { status: 400 });
        }

        if (agents.length > 50) {
            return NextResponse.json({ error: 'Maximum 50 agents per batch' }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            const results: MatchResult[] = [];

            for (const agent of agents) {
                if (!agent.first_name || !agent.last_name) {
                    results.push({
                        input: agent,
                        action: 'SKIP_CONFLICT',
                        matched_user_id: null,
                        matched_user_name: null,
                        match_type: null,
                        existing_data: null,
                        will_send_invite: false,
                        warnings: ['Missing first_name or last_name']
                    });
                    continue;
                }

                const normalizedEmail = agent.email?.trim().toLowerCase();
                let matchedUser: any = null;
                let matchType: string | null = null;
                const warnings: string[] = [];

                // Priority 1: Email match
                if (normalizedEmail) {
                    const { rows } = await client.query(
                        'SELECT id, first_name, last_name, email, status, login_status, role FROM users WHERE LOWER(email) = $1',
                        [normalizedEmail]
                    );
                    if (rows.length > 0) {
                        if (rows[0].login_status === 'ACTIVE' && rows[0].email !== rows[0].id + '@placeholder.local') {
                            // Active user with this email already
                            results.push({
                                input: agent,
                                action: 'SKIP_CONFLICT',
                                matched_user_id: rows[0].id,
                                matched_user_name: `${rows[0].first_name} ${rows[0].last_name}`,
                                match_type: 'EMAIL_CONFLICT',
                                existing_data: null,
                                will_send_invite: false,
                                warnings: [`Email ${normalizedEmail} already belongs to ${rows[0].first_name} ${rows[0].last_name}`]
                            });
                            continue;
                        }
                        matchedUser = rows[0];
                        matchType = 'EXACT_EMAIL';
                    }
                }

                // Priority 2: Alias match
                if (!matchedUser) {
                    const searchNames = [`${agent.first_name} ${agent.last_name}`, agent.first_name, agent.last_name];
                    const { rows } = await client.query(`
                        SELECT DISTINCT u.id, u.first_name, u.last_name, u.email, u.status, u.login_status, u.role, ada.alias_name
                        FROM agent_dialer_aliases ada
                        JOIN users u ON u.id = ada.user_id
                        WHERE ada.alias_name ILIKE ANY($1) AND ada.is_active = true
                    `, [searchNames]);
                    if (rows.length === 1) {
                        matchedUser = rows[0];
                        matchType = 'ALIAS_MATCH';
                    } else if (rows.length > 1) {
                        // Multiple alias matches - ambiguous
                        const uniqueUsers = Array.from(new Map(rows.map((r: any) => [r.id, r])).values());
                        if (uniqueUsers.length === 1) {
                            matchedUser = uniqueUsers[0];
                            matchType = 'ALIAS_MATCH';
                        } else {
                            results.push({
                                input: agent,
                                action: 'AMBIGUOUS_REVIEW',
                                matched_user_id: null,
                                matched_user_name: uniqueUsers.map(u => `${u.first_name} ${u.last_name}`).join(', '),
                                match_type: 'AMBIGUOUS_ALIAS',
                                existing_data: null,
                                will_send_invite: false,
                                warnings: [`Multiple users match aliases: ${uniqueUsers.map(u => u.first_name + ' ' + u.last_name).join(', ')}`]
                            });
                            continue;
                        }
                    }
                }

                // Priority 3: Exact name match
                if (!matchedUser) {
                    const { rows } = await client.query(`
                        SELECT id, first_name, last_name, email, status, login_status, role
                        FROM users
                        WHERE LOWER(TRIM(first_name)) = LOWER(TRIM($1))
                          AND LOWER(TRIM(last_name)) = LOWER(TRIM($2))
                    `, [agent.first_name, agent.last_name]);
                    if (rows.length === 1) {
                        matchedUser = rows[0];
                        matchType = 'EXACT_NAME';
                    } else if (rows.length > 1) {
                        results.push({
                            input: agent,
                            action: 'AMBIGUOUS_REVIEW',
                            matched_user_id: null,
                            matched_user_name: rows.map(r => `${r.first_name} ${r.last_name} (${r.email})`).join(', '),
                            match_type: 'AMBIGUOUS_NAME',
                            existing_data: null,
                            will_send_invite: false,
                            warnings: [`Multiple users match name: ${agent.first_name} ${agent.last_name}`]
                        });
                        continue;
                    }
                }

                if (matchedUser) {
                    // Get existing data
                    const { rows: [data] } = await client.query(`
                        SELECT
                            COALESCE((SELECT COUNT(*)::int FROM applications a WHERE a.agent_id = $1 AND a.status = 'ISSUED'), 0) as policies,
                            COALESCE((SELECT SUM(p.annual_premium)::numeric FROM policies p JOIN applications a ON a.id = p.application_id WHERE a.agent_id = $1 AND a.status = 'ISSUED'), 0) as ap,
                            COALESCE((SELECT COUNT(*)::int FROM call_facts cf WHERE cf.agent_id = $1), 0) as calls
                    `, [matchedUser.id]);

                    const { rows: aliases } = await client.query(
                        'SELECT alias_name FROM agent_dialer_aliases WHERE user_id = $1 AND is_active = true',
                        [matchedUser.id]
                    );

                    const { rows: orgRows } = await client.query(`
                        SELECT o.name FROM organization_memberships om
                        JOIN organizations o ON o.id = om.organization_id
                        WHERE om.user_id = $1 AND om.is_primary = true AND om.is_active = true
                    `, [matchedUser.id]);

                    const isUpgrade = matchedUser.login_status === 'NO_LOGIN' || matchedUser.login_status === 'INVITE_PENDING';

                    if (!isUpgrade && normalizedEmail && matchedUser.email.includes('@placeholder.local')) {
                        // Still upgradeable if placeholder email
                    }

                    results.push({
                        input: agent,
                        action: isUpgrade || matchedUser.email.includes('@placeholder.local') ? 'UPGRADE_EXISTING' : 'SKIP_CONFLICT',
                        matched_user_id: matchedUser.id,
                        matched_user_name: `${matchedUser.first_name} ${matchedUser.last_name}`,
                        match_type: matchType,
                        existing_data: {
                            policies: data.policies,
                            ap: parseFloat(data.ap) || 0,
                            calls: data.calls,
                            aliases: aliases.map((a: any) => a.alias_name),
                            org: orgRows[0]?.name || null,
                            login_status: matchedUser.login_status
                        },
                        will_send_invite: !!agent.send_invite,
                        warnings: isUpgrade ? [] : [`User ${matchedUser.first_name} ${matchedUser.last_name} already has an active login`]
                    });
                } else {
                    // No match - will create new
                    if (!normalizedEmail) {
                        warnings.push('No email provided — user will be created as NO_LOGIN reporting identity');
                    }
                    results.push({
                        input: agent,
                        action: 'CREATE_NEW',
                        matched_user_id: null,
                        matched_user_name: null,
                        match_type: null,
                        existing_data: null,
                        will_send_invite: !!agent.send_invite && !!normalizedEmail,
                        warnings
                    });
                }
            }

            // If preview mode, return results without executing
            if (preview !== false) {
                const summary = {
                    total: results.length,
                    upgrades: results.filter(r => r.action === 'UPGRADE_EXISTING').length,
                    new_users: results.filter(r => r.action === 'CREATE_NEW').length,
                    conflicts: results.filter(r => r.action === 'SKIP_CONFLICT').length,
                    ambiguous: results.filter(r => r.action === 'AMBIGUOUS_REVIEW').length,
                    invites_to_send: results.filter(r => r.will_send_invite).length
                };
                return NextResponse.json({ preview: true, results, summary });
            }

            // EXECUTE MODE
            await client.query('BEGIN');

            for (const result of results) {
                if (result.action === 'SKIP_CONFLICT' || result.action === 'AMBIGUOUS_REVIEW') {
                    result.executed = false;
                    continue;
                }

                const normalizedEmail = result.input.email?.trim().toLowerCase();
                const protocol = req.headers.get('x-forwarded-proto') || 'http';
                const host = req.headers.get('host');

                if (result.action === 'UPGRADE_EXISTING' && result.matched_user_id) {
                    // Update email
                    if (normalizedEmail) {
                        await client.query('UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2', [normalizedEmail, result.matched_user_id]);
                    }

                    // Default manager rule
                    const { rows: [orgInfo] } = await client.query(`
                        SELECT om.id, om.reports_to_user_id, o.org_type
                        FROM organization_memberships om
                        JOIN organizations o ON o.id = om.organization_id
                        WHERE om.user_id = $1 AND om.is_primary = true AND om.is_active = true
                    `, [result.matched_user_id]);

                    if (orgInfo && orgInfo.org_type === 'MASTER_AGENCY' && !orgInfo.reports_to_user_id) {
                        await client.query(
                            'UPDATE organization_memberships SET reports_to_user_id = $1, updated_at = NOW() WHERE id = $2',
                            [ADMIN_HOUSE_ID, orgInfo.id]
                        );
                    }

                    if (result.will_send_invite && normalizedEmail) {
                        const rawToken = crypto.randomBytes(32).toString('hex');
                        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
                        const orgId = orgInfo ? (await client.query('SELECT organization_id FROM organization_memberships WHERE id = $1', [orgInfo.id])).rows[0]?.organization_id : null;
                        const invitedRole = orgInfo ? (await client.query('SELECT membership_role FROM organization_memberships WHERE id = $1', [orgInfo.id])).rows[0]?.membership_role || 'ORG_AGENT' : 'ORG_AGENT';

                        await client.query(`
                            INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, reports_to_user_id, invite_token_hash, expires_at)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() + INTERVAL '7 days')
                        `, [orgId, normalizedEmail, result.input.first_name, result.input.last_name, invitedRole, admin.id, orgInfo?.reports_to_user_id || ADMIN_HOUSE_ID, tokenHash]);

                        await client.query(
                            'UPDATE users SET login_status = $1, invited_at = NOW(), invited_by_user_id = $2 WHERE id = $3',
                            ['INVITE_PENDING', admin.id, result.matched_user_id]
                        );

                        const inviteUrl = `${protocol}://${host}/invites/accept?token=${rawToken}`;
                        result.invite_url = inviteUrl;

                        const { JobQueueService } = await import('@/lib/services/job-queue.service');
                        await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                            type: 'ONBOARDING',
                            to: normalizedEmail,
                            subject: `You've been invited to join Meta Coast Financial CRM`,
                            text: `Hi ${result.input.first_name}, click here to set up your account: ${inviteUrl}`,
                            html: `<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;"><h2 style="color: #0F172A;">Join Meta Coast Financial CRM</h2><p>Hi ${result.input.first_name},</p><p>Click below to set up your account:</p><div style="margin: 32px 0;"><a href="${inviteUrl}" style="background-color: #0F172A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept Invitation</a></div><p style="color: #64748B; font-size: 14px;">This link expires in 7 days.</p></div>`
                        }, `BULK_INVITE_${result.matched_user_id}`, {}, client);
                    }

                    result.executed = true;
                    result.result_user_id = result.matched_user_id;

                    await emitSystemEvent({
                        event_type: 'USER_BULK_UPGRADED',
                        entity_type: 'USER',
                        entity_id: result.matched_user_id,
                        user_id: admin.id,
                        payload: { email: normalizedEmail, send_invite: result.will_send_invite }
                    }, client);

                } else if (result.action === 'CREATE_NEW') {
                    const role = result.input.role || 'AGENT';
                    const placeholderEmail = normalizedEmail || `no-reply-${crypto.randomUUID()}@placeholder.local`;
                    const loginStatus = normalizedEmail ? (result.will_send_invite ? 'INVITE_PENDING' : 'NO_LOGIN') : 'NO_LOGIN';
                    const userStatus = normalizedEmail && result.will_send_invite ? 'SUSPENDED' : 'SUSPENDED';

                    const { rows: [newUser] } = await client.query(`
                        INSERT INTO users (first_name, last_name, email, role, status, login_status, is_active)
                        VALUES ($1, $2, $3, $4, $5, $6, true)
                        RETURNING id
                    `, [result.input.first_name, result.input.last_name, placeholderEmail, role, userStatus, loginStatus]);

                    result.executed = true;
                    result.result_user_id = newUser.id;

                    // Add aliases
                    if (result.input.aliases && Array.isArray(result.input.aliases)) {
                        for (const alias of result.input.aliases) {
                            const trimmed = alias.trim();
                            if (!trimmed) continue;
                            try {
                                // Get a default org for the alias
                                const { rows: orgRows } = await client.query(
                                    "SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1"
                                );
                                const orgId = orgRows[0]?.id;
                                if (orgId) {
                                    await client.query(`
                                        INSERT INTO agent_dialer_aliases (user_id, organization_id, source_system, alias_name, is_active, created_by_user_id)
                                        VALUES ($1, $2, 'BULK_ONBOARD', $3, true, $4)
                                        ON CONFLICT (alias_name) DO NOTHING
                                    `, [newUser.id, orgId, trimmed, admin.id]);
                                }
                            } catch (_) { /* skip duplicate aliases */ }
                        }
                    }

                    if (result.will_send_invite && normalizedEmail) {
                        const rawToken = crypto.randomBytes(32).toString('hex');
                        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
                        const { rows: orgRows } = await client.query(
                            "SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1"
                        );
                        const orgId = orgRows[0]?.id;

                        if (orgId) {
                            await client.query(`
                                INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, reports_to_user_id, invite_token_hash, expires_at)
                                VALUES ($1, $2, $3, $4, 'ORG_AGENT', $5, $6, $7, NOW() + INTERVAL '7 days')
                            `, [orgId, normalizedEmail, result.input.first_name, result.input.last_name, admin.id, ADMIN_HOUSE_ID, tokenHash]);

                            await client.query(
                                'UPDATE users SET invited_at = NOW(), invited_by_user_id = $1 WHERE id = $2',
                                [admin.id, newUser.id]
                            );

                            const inviteUrl = `${protocol}://${host}/invites/accept?token=${rawToken}`;
                            result.invite_url = inviteUrl;

                            const { JobQueueService } = await import('@/lib/services/job-queue.service');
                            await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                                type: 'ONBOARDING',
                                to: normalizedEmail,
                                subject: `You've been invited to join Meta Coast Financial CRM`,
                                text: `Hi ${result.input.first_name}, click here to accept: ${inviteUrl}`,
                                html: `<div style="font-family: sans-serif;"><h2>Join Meta Coast Financial CRM</h2><p>Hi ${result.input.first_name},</p><p>Click below to set up your account:</p><div style="margin: 32px 0;"><a href="${inviteUrl}" style="background-color: #0F172A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">Accept Invitation</a></div></div>`
                            }, `BULK_INVITE_NEW_${newUser.id}`, {}, client);
                        }
                    }

                    await emitSystemEvent({
                        event_type: 'USER_BULK_CREATED',
                        entity_type: 'USER',
                        entity_id: newUser.id,
                        user_id: admin.id,
                        payload: { first_name: result.input.first_name, last_name: result.input.last_name, email: normalizedEmail }
                    }, client);
                }
            }

            await client.query('COMMIT');

            const summary = {
                total: results.length,
                executed: results.filter(r => r.executed).length,
                upgrades: results.filter(r => r.action === 'UPGRADE_EXISTING' && r.executed).length,
                new_users: results.filter(r => r.action === 'CREATE_NEW' && r.executed).length,
                skipped: results.filter(r => !r.executed).length,
                invites_sent: results.filter(r => r.invite_url).length
            };

            return NextResponse.json({ preview: false, results, summary });
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
