/**
 * Default Manager Resolution Service
 *
 * Resolves the default reporting manager for organization memberships.
 *
 * Rules:
 *   1. Meta Coast internal agents with no reports_to_user_id → Admin / House
 *   2. Existing reports_to_user_id values are NEVER overwritten
 *   3. Downline agency users are NOT defaulted to Meta Coast Admin
 *   4. Default manager assignment is REPORTING HIERARCHY ONLY — no comp override
 *   5. Audit event written for every default assignment
 *   6. Promoted agents (ORG_MANAGER) keep their existing reports_to but can receive reports
 *   7. Demoted managers must have direct reports reassigned first
 */

import { pool } from '@/lib/db/pool';
import { PoolClient } from 'pg';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

// ── Constants ────────────────────────────────────────────────────────────────

/** Admin / House user — the universal default manager for internal agents */
export const ADMIN_HOUSE_USER_ID = '22222222-2222-2222-2222-222222222222';

/** Meta Coast internal organization IDs (HQ + Direct) */
export const META_COAST_INTERNAL_ORG_IDS = new Set([
    '11111111-1111-1111-1111-111111111111', // Meta Coast Financial (HQ/parent)
    '8346c555-91c2-44f9-b5af-806d84be990a', // Meta Coast Direct (internal team)
]);

/** Roles eligible for default Admin manager assignment */
const INTERNAL_AGENT_ROLES = new Set([
    'ORG_AGENT',
]);

// ── Types ────────────────────────────────────────────────────────────────────

export interface DefaultManagerResolution {
    user_id: string;
    organization_id: string;
    membership_role: string;
    current_reports_to: string | null;
    resolved_reports_to: string | null;
    resolution_reason: string;
    action_taken: 'ASSIGNED_DEFAULT' | 'ALREADY_ASSIGNED' | 'NOT_ELIGIBLE' | 'SKIPPED_DOWNLINE';
}

// ── Core Resolution Logic ────────────────────────────────────────────────────

/**
 * Resolves the default manager for a single membership.
 *
 * Returns the user_id of the default manager, or null if no default applies.
 * Does NOT mutate data — this is a pure resolver.
 */
export function resolveDefaultManagerForMembership(
    userId: string,
    organizationId: string,
    membershipRole: string,
    currentReportsTo: string | null
): DefaultManagerResolution {
    // Rule 5: Never overwrite existing reports_to_user_id
    if (currentReportsTo !== null) {
        return {
            user_id: userId,
            organization_id: organizationId,
            membership_role: membershipRole,
            current_reports_to: currentReportsTo,
            resolved_reports_to: currentReportsTo,
            resolution_reason: 'Existing manager assignment preserved — not overwritten',
            action_taken: 'ALREADY_ASSIGNED',
        };
    }

    // Rule 3: Only apply to Meta Coast internal orgs
    if (!META_COAST_INTERNAL_ORG_IDS.has(organizationId)) {
        return {
            user_id: userId,
            organization_id: organizationId,
            membership_role: membershipRole,
            current_reports_to: null,
            resolved_reports_to: null,
            resolution_reason: 'Non-internal org — default Admin manager not applied. Downline agencies use their own manager hierarchy.',
            action_taken: 'SKIPPED_DOWNLINE',
        };
    }

    // Rule 1: Internal agents without a manager → Admin / House
    if (INTERNAL_AGENT_ROLES.has(membershipRole)) {
        // Don't self-assign Admin as their own manager
        if (userId === ADMIN_HOUSE_USER_ID) {
            return {
                user_id: userId,
                organization_id: organizationId,
                membership_role: membershipRole,
                current_reports_to: null,
                resolved_reports_to: null,
                resolution_reason: 'Admin/House user — does not report to self',
                action_taken: 'NOT_ELIGIBLE',
            };
        }

        return {
            user_id: userId,
            organization_id: organizationId,
            membership_role: membershipRole,
            current_reports_to: null,
            resolved_reports_to: ADMIN_HOUSE_USER_ID,
            resolution_reason: 'Meta Coast internal agent with no manager — defaulted to Admin / House',
            action_taken: 'ASSIGNED_DEFAULT',
        };
    }

    // Rule 6: Managers/Owners keep their existing reports_to (null is OK for them)
    return {
        user_id: userId,
        organization_id: organizationId,
        membership_role: membershipRole,
        current_reports_to: null,
        resolved_reports_to: null,
        resolution_reason: `Role ${membershipRole} does not auto-default to Admin — managers/owners set explicitly`,
        action_taken: 'NOT_ELIGIBLE',
    };
}

// ── Database Operations ──────────────────────────────────────────────────────

/**
 * Applies the default manager to a single membership row.
 * Writes the audit event. Returns the resolution result.
 *
 * @param client - Optional PoolClient for transactional use
 * @param membershipId - The organization_memberships.id row
 * @param userId - The user being assigned
 * @param organizationId - The org the membership belongs to
 * @param membershipRole - ORG_AGENT, ORG_MANAGER, etc.
 * @param currentReportsTo - Current reports_to_user_id value
 * @param actingUserId - Who is performing this action (for audit)
 * @param source - Audit source context
 */
export async function applyDefaultManagerIfNeeded(
    client: PoolClient | null,
    membershipId: string,
    userId: string,
    organizationId: string,
    membershipRole: string,
    currentReportsTo: string | null,
    actingUserId: string,
    source: 'SYSTEM_AUTOMATION' | 'IMPORT_JOB' | 'UI_ADMIN' = 'SYSTEM_AUTOMATION'
): Promise<DefaultManagerResolution> {
    const resolution = resolveDefaultManagerForMembership(
        userId,
        organizationId,
        membershipRole,
        currentReportsTo
    );

    if (resolution.action_taken !== 'ASSIGNED_DEFAULT' || !resolution.resolved_reports_to) {
        return resolution;
    }

    // Apply the update
    const queryRunner = client || pool;
    await queryRunner.query(
        `UPDATE organization_memberships 
         SET reports_to_user_id = $1, updated_at = NOW() 
         WHERE id = $2 AND reports_to_user_id IS NULL`,
        [resolution.resolved_reports_to, membershipId]
    );

    // Rule 7: Audit event
    await writeAuditLog(
        client as any,
        actingUserId,
        'DEFAULT_MANAGER_ASSIGNED',
        'MEMBERSHIP',
        membershipId,
        { reports_to_user_id: null },
        { reports_to_user_id: resolution.resolved_reports_to },
        source,
        null,                // actorRole
        organizationId,      // organizationId
        userId,              // targetUserId
        null,                // deniedReason
        {
            assignment_type: 'DEFAULT_ADMIN_HOUSE',
            reason: resolution.resolution_reason,
            admin_user_id: ADMIN_HOUSE_USER_ID,
            note: 'Reporting hierarchy only — no compensation override created',
        }
    );

    return resolution;
}

/**
 * Batch-apply default manager to all eligible Meta Coast internal memberships.
 * Safe for re-runs — will not overwrite existing assignments.
 */
export async function applyDefaultManagerBatch(
    actingUserId: string,
    source: 'SYSTEM_AUTOMATION' | 'IMPORT_JOB' | 'UI_ADMIN' = 'SYSTEM_AUTOMATION'
): Promise<{ applied: DefaultManagerResolution[]; skipped: DefaultManagerResolution[] }> {
    const applied: DefaultManagerResolution[] = [];
    const skipped: DefaultManagerResolution[] = [];

    // Fetch all active primary memberships in internal orgs
    const internalOrgIds = Array.from(META_COAST_INTERNAL_ORG_IDS);
    const { rows: memberships } = await pool.query(
        `SELECT om.id as membership_id, om.user_id, om.organization_id, om.membership_role, om.reports_to_user_id
         FROM organization_memberships om
         WHERE om.is_active = true 
           AND om.is_primary = true 
           AND om.organization_id = ANY($1)
         ORDER BY om.user_id`,
        [internalOrgIds]
    );

    for (const mem of memberships) {
        const resolution = await applyDefaultManagerIfNeeded(
            null,
            mem.membership_id,
            mem.user_id,
            mem.organization_id,
            mem.membership_role,
            mem.reports_to_user_id,
            actingUserId,
            source
        );

        if (resolution.action_taken === 'ASSIGNED_DEFAULT') {
            applied.push(resolution);
        } else {
            skipped.push(resolution);
        }
    }

    return { applied, skipped };
}

// ── Demotion Guard ───────────────────────────────────────────────────────────

/**
 * Rule 4: Check whether a manager has direct reports before allowing demotion.
 * Returns the list of direct reports if any exist.
 */
export async function getDirectReportsForUser(userId: string): Promise<{
    has_direct_reports: boolean;
    direct_reports: Array<{ user_id: string; first_name: string; last_name: string; membership_role: string }>;
}> {
    const { rows } = await pool.query(
        `SELECT om.user_id, u.first_name, u.last_name, om.membership_role
         FROM organization_memberships om
         JOIN users u ON om.user_id = u.id
         WHERE om.reports_to_user_id = $1 AND om.is_active = true`,
        [userId]
    );

    return {
        has_direct_reports: rows.length > 0,
        direct_reports: rows,
    };
}

/**
 * Rule 4: Guard check before demoting a manager.
 * Throws if the manager still has unresolved direct reports.
 */
export async function guardManagerDemotion(userId: string): Promise<void> {
    const { has_direct_reports, direct_reports } = await getDirectReportsForUser(userId);
    if (has_direct_reports) {
        const names = direct_reports.map(r => `${r.first_name} ${r.last_name} (${r.membership_role})`).join(', ');
        throw new Error(
            `Cannot demote user ${userId}: they still have ${direct_reports.length} direct report(s) that must be reassigned first: ${names}`
        );
    }
}
