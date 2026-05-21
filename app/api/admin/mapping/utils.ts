export function normalizeDid(did: string | null | undefined) {
    if (!did) return { normalized: null, e164: null };
    const digits = did.replace(/\\D/g, '');
    if (!digits) return { normalized: null, e164: null };
    
    // Assume US numbers for now, strip leading 1 if it exists for the normalized 10-digit
    let normalized = digits;
    if (normalized.length === 11 && normalized.startsWith('1')) {
        normalized = normalized.substring(1);
    }
    
    const e164 = normalized.length === 10 ? `+1${normalized}` : `+${digits}`;
    return { normalized, e164 };
}

export function determineMappingConfidence(row: any) {
    if (row.ad_group_id) return { type: 'Exact Ad Group', confidence: 'High' };
    if (row.campaign_id) return { type: 'Exact Campaign', confidence: 'High' };
    if (row.did_number) return { type: 'Exact DID + Date', confidence: 'Medium' };
    if (row.campaign_name || row.ad_group_name) return { type: 'Name Pattern', confidence: 'Low' };
    return { type: 'Fallback', confidence: 'Lowest' };
}
