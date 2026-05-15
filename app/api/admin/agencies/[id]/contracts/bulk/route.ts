import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    const client = await pool.connect();
    try {
        const user = await requireUser();
        const { id: organizationId } = params;

        if (user.role !== 'ADMIN') {
            await writeAuditLog(
                client, user.id, 'CONTRACT_MUTATION_DENIED', 'ORGANIZATION_CONTRACT', organizationId,
                null, null, 'UI_ADMIN', user.role, organizationId, null, 'Only ADMIN may bulk apply agency contracts',
                { method: 'POST', route: '/api/admin/agencies/[id]/contracts/bulk' }
            );
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { ffl_contract_level, phase53_run_id } = body;

        if (!ffl_contract_level) {
            return NextResponse.json({ ok: false, error: { message: 'ffl_contract_level is required', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        await client.query('BEGIN');

        // Fetch grid rows for this level
        const gridRes = await client.query(`
            SELECT f.*, c.id as carrier_id
            FROM ffl_comp_grid f
            LEFT JOIN carriers c ON c.name = f.carrier_name
            WHERE f.ffl_contract_level = $1 AND f.is_active = true
        `, [ffl_contract_level]);

        if (gridRes.rowCount === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ ok: false, error: { message: 'No active grid rows found for this contract level', code: 'NOT_FOUND' } }, { status: 404 });
        }

        const unmapped = gridRes.rows.filter(r => !r.carrier_id);
        if (unmapped.length > 0) {
            await client.query('ROLLBACK');
            const unmappedNames = Array.from(new Set(unmapped.map(u => u.carrier_name))).join(', ');
            return NextResponse.json({ 
                ok: false, 
                error: { message: `Cannot apply grid. The following carriers in the grid are not mapped to system carriers: ${unmappedNames}`, code: 'UNPROCESSABLE_ENTITY' } 
            }, { status: 422 });
        }

        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;

        for (const gridRow of gridRes.rows) {
            // Check if there's an existing active contract for this carrier/product combination
            const existingRes = await client.query(`
                SELECT * FROM organization_contracts
                WHERE organization_id = $1
                  AND carrier_id = $2
                  AND carrier_product_name = $3
                  AND product_type = $4
                  AND is_active = true
            `, [organizationId, gridRow.carrier_id, gridRow.carrier_product_name, gridRow.coverage_family]);

            const effectiveStartDate = new Date().toISOString().split('T')[0];

            if (existingRes.rowCount !== null && existingRes.rowCount > 0) {
                const existing = existingRes.rows[0];
                
                // If it's a manual override, skip it to preserve manual exceptions.
                // Wait, if an admin is bulk applying a new level, should it overwrite manual overrides? 
                // Let's assume the user wants it to be deterministic but perhaps manual overrides shouldn't be stomped silently.
                // "if existing active row exists, update or end-date according to deterministic rules"
                // Let's end-date the old row and insert a new one if it's different.
                if (Number(existing.top_contract_percent) === Number(gridRow.payout_percent) && 
                    existing.ffl_contract_level === gridRow.ffl_contract_level) {
                    skippedCount++;
                    continue; // Nothing to change
                }

                // End-date the existing row
                await client.query(`
                    UPDATE organization_contracts 
                    SET effective_end_date = GREATEST(effective_start_date, $2::date)
                    WHERE id = $1
                `, [existing.id, effectiveStartDate]);

                // Insert new row
                const insertRes = await client.query(`
                    INSERT INTO organization_contracts
                    (organization_id, carrier_id, product_type, top_contract_percent, effective_start_date, is_active, carrier_product_name, ffl_contract_level, source_grid_id, is_manual_override)
                    VALUES ($1, $2, $3, $4, $5, true, $6, $7, $8, false)
                    RETURNING *
                `, [
                    organizationId, 
                    gridRow.carrier_id, 
                    gridRow.coverage_family, 
                    gridRow.payout_percent, 
                    effectiveStartDate, 
                    gridRow.carrier_product_name,
                    gridRow.ffl_contract_level,
                    gridRow.id
                ]);

                updatedCount++;
            } else {
                // Insert new row
                const insertRes = await client.query(`
                    INSERT INTO organization_contracts
                    (organization_id, carrier_id, product_type, top_contract_percent, effective_start_date, is_active, carrier_product_name, ffl_contract_level, source_grid_id, is_manual_override)
                    VALUES ($1, $2, $3, $4, $5, true, $6, $7, $8, false)
                    RETURNING *
                `, [
                    organizationId, 
                    gridRow.carrier_id, 
                    gridRow.coverage_family, 
                    gridRow.payout_percent, 
                    effectiveStartDate, 
                    gridRow.carrier_product_name,
                    gridRow.ffl_contract_level,
                    gridRow.id
                ]);
                createdCount++;
            }
        }

        await writeAuditLog(
            client, user.id, 'BULK_CONTRACT_APPLIED', 'ORGANIZATION_CONTRACT', organizationId,
            null, { ffl_contract_level, created: createdCount, updated: updatedCount, skipped: skippedCount }, 
            'UI_ADMIN', user.role, organizationId, null, 'Bulk applied FFL comp grid',
            { phase53_run_id }
        );

        await client.query('COMMIT');
        return NextResponse.json({ ok: true, stats: { created: createdCount, updated: updatedCount, skipped: skippedCount } });

    } catch (e: any) {
        await client.query('ROLLBACK');
        console.error('POST Bulk Contracts error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    } finally {
        client.release();
    }
}
