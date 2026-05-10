import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { requireUser } from '@/lib/auth/require-user';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(req.url);
        const q = searchParams.get('q') || '';
        
        const limit = Math.min(parseInt(searchParams.get('limit') || '25', 10), 50);
        const offset = parseInt(searchParams.get('offset') || '0', 10);
        
        const typesStr = searchParams.get('types') || 'all';
        const validTypes = new Set(['applications', 'tasks', 'documents', 'producer_statements', 'agency_statements', 'policy_commissions', 'leads', 'clients']);
        const searchTypes = typesStr === 'all' 
            ? Array.from(validTypes) 
            : typesStr.split(',').filter(t => validTypes.has(t));

        if (!q || q.length < 2) {
            return NextResponse.json({ ok: true, data: [], meta: { limit, offset, total_count: 0, has_more: false } });
        }

        const exactQuery = `%${q}%`;
        const startsWithQuery = `${q}%`;
        
        // Fetch enough candidates from each entity to ensure safe global pagination
        const candidateCap = limit + offset;
        
        let orgId: string | null = user.organization_id!;
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            orgId = searchParams.get('organization_id') || null;
        }
        
        const isAgent = user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS';
        const agentId = isAgent ? user.id : null;

        const queries = [];

        // 1. Applications
        if (searchTypes.includes('applications')) {
            queries.push(
                pool.query(`
                    SELECT id, 'application' as type, 'App ' || SUBSTRING(id::text, 1, 8) as name, product_type::text as secondary_info, created_at,
                    CASE WHEN id::text ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                    FROM applications 
                    WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                    AND (id::text ILIKE $2 OR status::text ILIKE $2)
                    AND ($3::uuid IS NULL OR agent_id = $3::uuid)
                    ORDER BY rank_score DESC, created_at DESC LIMIT $4
                `, [orgId, exactQuery, agentId, candidateCap, startsWithQuery])
            );
        }

        // 2. Tasks
        if (searchTypes.includes('tasks')) {
            queries.push(
                pool.query(`
                    SELECT id, 'task' as type, title as name, status::text as secondary_info, created_at,
                    CASE WHEN title ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                    FROM tasks 
                    WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                    AND (title ILIKE $2 OR description ILIKE $2)
                    AND ($3::uuid IS NULL OR assigned_user_id = $3::uuid OR created_by_user_id = $3::uuid)
                    ORDER BY rank_score DESC, created_at DESC LIMIT $4
                `, [orgId, exactQuery, agentId, candidateCap, startsWithQuery])
            );
        }

        // 3. Documents
        if (searchTypes.includes('documents')) {
            if (!isAgent) {
                queries.push(
                    pool.query(`
                        SELECT id, 'document' as type, file_name as name, document_type::text as secondary_info, uploaded_at as created_at,
                        CASE WHEN file_name ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                        FROM documents 
                        WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                        AND (file_name ILIKE $2 OR title ILIKE $2)
                        AND is_archived = false
                        ORDER BY rank_score DESC, uploaded_at DESC LIMIT $4
                    `, [orgId, exactQuery, null, candidateCap, startsWithQuery])
                );
            }
        }

        // 4. Producer Statements
        if (searchTypes.includes('producer_statements')) {
            queries.push(
                pool.query(`
                    SELECT id, 'producer_statement' as type, statement_type::text as name, status::text as secondary_info, generated_at as created_at,
                    CASE WHEN statement_type::text ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                    FROM producer_statements 
                    WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                    AND (statement_type::text ILIKE $2 OR id::text ILIKE $2)
                    AND ($3::uuid IS NULL OR user_id = $3::uuid)
                    ORDER BY rank_score DESC, generated_at DESC LIMIT $4
                `, [orgId, exactQuery, agentId, candidateCap, startsWithQuery])
            );
        }

        // 5. Agency Statements
        if (searchTypes.includes('agency_statements')) {
            if (!isAgent) {
                queries.push(
                    pool.query(`
                        SELECT id, 'agency_statement' as type, statement_type::text as name, status::text as secondary_info, generated_at as created_at,
                        CASE WHEN statement_type::text ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                        FROM agency_statements 
                        WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                        AND (statement_type::text ILIKE $2 OR id::text ILIKE $2)
                        ORDER BY rank_score DESC, generated_at DESC LIMIT $4
                    `, [orgId, exactQuery, null, candidateCap, startsWithQuery])
                );
            }
        }

        // 6. Policy Commissions
        if (searchTypes.includes('policy_commissions')) {
            queries.push(
                pool.query(`
                    SELECT id, 'policy_commission' as type, 'Commission ' || SUBSTRING(id::text, 1, 8) as name, payout_status::text as secondary_info, created_at,
                    CASE WHEN id::text ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                    FROM policy_commissions 
                    WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                    AND id::text ILIKE $2
                    AND ($3::uuid IS NULL OR agent_id = $3::uuid)
                    ORDER BY rank_score DESC, created_at DESC LIMIT $4
                `, [orgId, exactQuery, agentId, candidateCap, startsWithQuery])
            );
        }

        // 7. Leads
        if (searchTypes.includes('leads')) {
            queries.push(
                pool.query(`
                    SELECT id, 'lead' as type, first_name || ' ' || last_name as name, phone as secondary_info, created_at,
                    CASE WHEN first_name ILIKE $5 OR last_name ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                    FROM leads 
                    WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                    AND (first_name ILIKE $2 OR last_name ILIKE $2 OR email ILIKE $2 OR phone ILIKE $2)
                    AND ($3::uuid IS NULL OR assigned_agent_id = $3::uuid)
                    ORDER BY rank_score DESC, created_at DESC LIMIT $4
                `, [orgId, exactQuery, agentId, candidateCap, startsWithQuery])
            );
        }

        // 8. Clients
        if (searchTypes.includes('clients')) {
            queries.push(
                pool.query(`
                    SELECT id, 'client' as type, first_name || ' ' || last_name as name, phone as secondary_info, created_at,
                    CASE WHEN first_name ILIKE $5 OR last_name ILIKE $5 THEN 100 ELSE 50 END as rank_score, COUNT(*) OVER() as full_count
                    FROM clients 
                    WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
                    AND (first_name ILIKE $2 OR last_name ILIKE $2 OR email ILIKE $2 OR phone ILIKE $2)
                    AND ($3::uuid IS NULL OR assigned_agent_id = $3::uuid)
                    ORDER BY rank_score DESC, created_at DESC LIMIT $4
                `, [orgId, exactQuery, agentId, candidateCap, startsWithQuery])
            );
        }

        // Execute all cleanly
        const queryResults = await Promise.all(queries);
        
        let allCandidates: any[] = [];
        let totalCount = 0;

        for (const qr of queryResults) {
            if (qr.rows.length > 0) {
                totalCount += parseInt(qr.rows[0].full_count, 10);
                allCandidates.push(...qr.rows);
            }
        }

        // Global deterministic sort
        allCandidates.sort((a, b) => {
            if (a.rank_score !== b.rank_score) return b.rank_score - a.rank_score; // Higher rank first
            
            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (timeA !== timeB) return timeB - timeA; // Newer first
            
            return a.id.localeCompare(b.id); // Stable tiebreaker
        });

        // Global slice
        const paginatedData = allCandidates.slice(offset, offset + limit);
        const hasMore = offset + limit < totalCount;

        return NextResponse.json({ 
            ok: true, 
            data: paginatedData, 
            meta: { limit, offset, total_count: totalCount, has_more: hasMore } 
        });
    } catch (error: any) {
        console.error('SEARCH_ERR:', error);
        return NextResponse.json({ ok: false, error: { message: (error.code ? error.message : 'An unexpected server error occurred') } }, { status: error.status || 500 });
    }
}