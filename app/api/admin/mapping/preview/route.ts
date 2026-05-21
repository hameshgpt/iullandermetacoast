import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { normalizeDid } from '../utils';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { ad_group_id, campaign_id, did_number, ad_group_name, campaign_name } = body;
        
        let queryStr = `
            SELECT sa.id, sa.allocated_amount
            FROM spend_allocations sa
            JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
            WHERE sa.allocation_basis = 'UNALLOCATED'
        `;
        let values: any[] = [];
        let clauses: string[] = [];
        
        if (ad_group_id) {
            clauses.push(`pr.source_ad_group_id = $${values.length + 1}`);
            values.push(ad_group_id);
        } else if (campaign_id) {
            clauses.push(`pr.source_campaign_id = $${values.length + 1}`);
            values.push(campaign_id);
        } else if (did_number) {
            const { normalized } = normalizeDid(did_number);
            clauses.push(`pr.did_number_normalized = $${values.length + 1}`);
            values.push(normalized);
        } else if (campaign_name || ad_group_name) {
            if (campaign_name) {
                clauses.push(`pr.source_campaign_name ILIKE $${values.length + 1}`);
                values.push(`%${campaign_name}%`);
            }
            if (ad_group_name) {
                clauses.push(`pr.source_ad_group_name ILIKE $${values.length + 1}`);
                values.push(`%${ad_group_name}%`);
            }
        }
        
        if (clauses.length > 0) {
            queryStr += ' AND (' + clauses.join(' OR ') + ')';
        } else {
            return NextResponse.json({ ok: true, data: { matchedRows: 0, matchedSpend: 0 } });
        }
        
        const { rows } = await pool.query(queryStr, values);
        
        const matchedSpend = rows.reduce((sum, r) => sum + Number(r.allocated_amount || 0), 0);
        
        return NextResponse.json({ 
            ok: true, 
            data: { 
                matchedRows: rows.length, 
                matchedSpend 
            } 
        });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
