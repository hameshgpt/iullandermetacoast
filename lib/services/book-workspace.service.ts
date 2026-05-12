import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';

const MANAGER_DOWNLINE_CTE = `
    WITH RECURSIVE primary_memberships AS (
        SELECT DISTINCT ON (user_id) user_id, organization_id
        FROM public.organization_memberships
        WHERE is_active = true
        ORDER BY user_id, is_primary DESC, created_at DESC
    ),
    manager_downline AS (
        SELECT m.id AS agent_id, ARRAY[m.id] AS path
        FROM public.users m
        WHERE m.id = $1
        UNION ALL
        SELECT child.id AS agent_id, md.path || child.id
        FROM public.users child
        JOIN primary_memberships child_om ON child_om.user_id = child.id
        JOIN manager_downline md ON child.manager_id = md.agent_id
        WHERE child_om.organization_id = $2 AND NOT child.id = ANY(md.path)
    )
`;

export class BookWorkspaceService {

    // --- Validation Helpers ---

    private static async validateEntityOwnership(user: AppUser, entityType: string, entityId: string): Promise<boolean> {
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            const table = entityType === 'CARRIER' ? 'carriers' : entityType === 'ORG' ? 'organizations' : 'users';
            const res = await pool.query(`SELECT 1 FROM ${table} WHERE id = $1`, [entityId]);
            return res.rows.length > 0;
        }

        if ((user.role as string) === 'AGENCY') {
            if (entityType === 'CARRIER') {
                const res = await pool.query(`SELECT 1 FROM carriers WHERE id = $1`, [entityId]);
                return res.rows.length > 0;
            }
            if (entityType === 'ORG') {
                return entityId === user.organization_id;
            }
            if (entityType === 'MANAGER' || entityType === 'AGENT') {
                // Must be in their org
                const res = await pool.query(`
                    SELECT 1 FROM organization_memberships 
                    WHERE user_id = $1 AND organization_id = $2 AND is_active = true
                `, [entityId, user.organization_id]);
                return res.rows.length > 0;
            }
        }

        if (user.role === 'MANAGER') {
            if (entityType === 'MANAGER') {
                return entityId === user.id;
            }
            if (entityType === 'AGENT') {
                const res = await pool.query(`
                    ${MANAGER_DOWNLINE_CTE}
                    SELECT 1 FROM manager_downline WHERE agent_id = $3
                `, [user.id, user.organization_id, entityId]);
                return res.rows.length > 0;
            }
            return false;
        }

        return false;
    }

    private static async validateAlertOwnership(user: AppUser, alertId: string): Promise<boolean> {
        const alertRes = await pool.query(`SELECT * FROM book_intelligence_alerts WHERE id = $1`, [alertId]);
        if (alertRes.rows.length === 0) return false;
        const alert = alertRes.rows[0];

        if (user.role === 'ADMIN' || user.role === 'OPS') return true;
        
        if ((user.role as string) === 'AGENCY') {
            return alert.organization_id === user.organization_id;
        }
        
        if (user.role === 'MANAGER') {
            if (alert.organization_id !== user.organization_id) return false;
            if (alert.scope_type === 'MANAGER' && alert.target_user_id === user.id) return true;
            if (alert.scope_type === 'AGENT') {
                const checkRes = await pool.query(`
                    ${MANAGER_DOWNLINE_CTE}
                    SELECT 1 FROM manager_downline WHERE agent_id = $3
                `, [user.id, user.organization_id, alert.target_user_id]);
                return checkRes.rows.length > 0;
            }
            return false;
        }

        return false;
    }

    // --- Watchlist ---

    public static async getWatchlist(user: AppUser) {
        if (user.role === 'AGENT') return [];
        
        const res = await pool.query(`
            SELECT * FROM book_watchlists WHERE user_id = $1 ORDER BY created_at DESC
        `, [user.id]);
        return res.rows;
    }

    public static async addToWatchlist(user: AppUser, entityType: string, entityId: string, metadata: any = {}) {
        if (user.role === 'AGENT') throw new Error("Producers cannot use watchlists");
        if (!['CARRIER', 'ORG', 'MANAGER', 'AGENT'].includes(entityType)) throw new Error("Invalid entity_type");
        
        const isValid = await this.validateEntityOwnership(user, entityType, entityId);
        if (!isValid) throw new Error("Entity not found or unauthorized");

        const res = await pool.query(`
            INSERT INTO book_watchlists (user_id, entity_type, entity_id, metadata)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (user_id, entity_type, entity_id) DO UPDATE SET metadata = EXCLUDED.metadata
            RETURNING *
        `, [user.id, entityType, entityId, metadata]);
        
        return res.rows[0];
    }

    public static async removeFromWatchlist(user: AppUser, id: string) {
        const res = await pool.query(`
            DELETE FROM book_watchlists WHERE id = $1 AND user_id = $2 RETURNING *
        `, [id, user.id]);
        if (res.rows.length === 0) throw new Error("Watchlist item not found or unauthorized");
        return res.rows[0];
    }

    // --- Decision Notes ---

    public static async getAlertNotes(user: AppUser, alertId: string) {
        if (user.role === 'AGENT') return [];
        const isValid = await this.validateAlertOwnership(user, alertId);
        if (!isValid) return [];

        const res = await pool.query(`
            SELECT n.*, u.first_name, u.last_name, u.email, u.role
            FROM book_decision_notes n
            JOIN users u ON u.id = n.author_id
            WHERE n.target_type = 'ALERT' AND n.alert_id = $1 AND n.deleted_at IS NULL
            ORDER BY n.created_at DESC
        `, [alertId]);
        return res.rows;
    }

    public static async getEntityNotes(user: AppUser, entityType: string, entityId: string) {
        if (user.role === 'AGENT') return [];
        const isValid = await this.validateEntityOwnership(user, entityType, entityId);
        if (!isValid) return [];

        const res = await pool.query(`
            SELECT n.*, u.first_name, u.last_name, u.email, u.role
            FROM book_decision_notes n
            JOIN users u ON u.id = n.author_id
            WHERE n.target_type = 'ENTITY' AND n.entity_type = $1 AND n.entity_id = $2 AND n.deleted_at IS NULL
            ORDER BY n.created_at DESC
        `, [entityType, entityId]);
        return res.rows;
    }

    public static async addAlertNote(user: AppUser, alertId: string, note: string) {
        if (user.role === 'AGENT') throw new Error("Producers cannot add notes");
        if (!note || note.trim().length === 0) throw new Error("Note cannot be empty");
        
        const isValid = await this.validateAlertOwnership(user, alertId);
        if (!isValid) throw new Error("Alert not found or unauthorized");

        const res = await pool.query(`
            INSERT INTO book_decision_notes (author_id, target_type, alert_id, note)
            VALUES ($1, 'ALERT', $2, $3)
            RETURNING *
        `, [user.id, alertId, note.trim()]);
        return res.rows[0];
    }

    public static async addEntityNote(user: AppUser, entityType: string, entityId: string, note: string) {
        if (user.role === 'AGENT') throw new Error("Producers cannot add notes");
        if (!['CARRIER', 'ORG', 'MANAGER', 'AGENT'].includes(entityType)) throw new Error("Invalid entity_type");
        if (!note || note.trim().length === 0) throw new Error("Note cannot be empty");

        const isValid = await this.validateEntityOwnership(user, entityType, entityId);
        if (!isValid) throw new Error("Entity not found or unauthorized");

        const res = await pool.query(`
            INSERT INTO book_decision_notes (author_id, target_type, entity_type, entity_id, note)
            VALUES ($1, 'ENTITY', $2, $3, $4)
            RETURNING *
        `, [user.id, entityType, entityId, note.trim()]);
        return res.rows[0];
    }

    public static async deleteNote(user: AppUser, noteId: string) {
        if (user.role === 'AGENT') throw new Error("Producers cannot delete notes");

        // First check if note exists and if the user is authorized to delete
        const noteRes = await pool.query(`SELECT * FROM book_decision_notes WHERE id = $1 AND deleted_at IS NULL`, [noteId]);
        if (noteRes.rows.length === 0) throw new Error("Note not found");
        const note = noteRes.rows[0];

        // Admin/Ops can delete any note. Authors can delete their own notes.
        let canDelete = false;
        if (user.role === 'ADMIN' || user.role === 'OPS' || note.author_id === user.id) {
            canDelete = true;
        } else {
            // Technically agency/managers might be able to delete notes on entities they own,
            // but usually it's safer to just allow authors + Admins to delete. Let's restrict to author + Admin.
            throw new Error("Only the author or an Admin can delete this note");
        }

        const res = await pool.query(`
            UPDATE book_decision_notes SET deleted_at = NOW() WHERE id = $1 RETURNING *
        `, [noteId]);
        return res.rows[0];
    }
}
