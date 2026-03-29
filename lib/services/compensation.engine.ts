/**
 * Compensation Engine
 * 
 * Pure calculation service — handles matching + math only.
 * Does NOT write to DB directly. Returns a result struct
 * that the calling service (policies.service.ts) persists.
 */
import { PoolClient } from 'pg';

// ═══════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════

export type CompensationInput = {
  carrier_id: string;
  product_type: string;
  annual_premium: number;
  agent_contract_level: number;
  client_age: number | null;
  term_years: number | null;
  product_variant: string | null;
  business_date: Date | null;
};

export type CompensationResult = {
  comp_status: 'CALCULATED' | 'NEEDS_REVIEW';
  matched_schedule_id: string | null;
  agency_comp_percent: number | null;
  agency_gross_commission: number | null;
  agent_commission_percent: number;
  agent_advance_months: number;
  agent_commission_amount: number | null;
  agency_net_override_spread: number | null;
  review_reason: string | null;
};

// ═══════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════

const AGENT_COMMISSION_PERCENT = 35;
const AGENT_ADVANCE_MONTHS = 9;

// ═══════════════════════════════════════════════════════
// MAPPING VALIDATION
// ═══════════════════════════════════════════════════════

async function resolveCarrierProductMapping(
  client: PoolClient,
  carrierId: string,
  crmProductType: string
): Promise<{ id: string; schedule_product_code: string } | null> {
  const { rows } = await client.query(
    `SELECT id, schedule_product_code 
     FROM carrier_product_mappings 
     WHERE carrier_id = $1 AND crm_product_type = $2
     LIMIT 1`,
    [carrierId, crmProductType]
  );
  return rows[0] || null;
}

// ═══════════════════════════════════════════════════════
// SCHEDULE MATCHING — Strict deterministic precedence
// ═══════════════════════════════════════════════════════

async function findMatchingSchedule(
  client: PoolClient,
  mappingId: string,
  contractLevel: number,
  clientAge: number | null,
  termYears: number | null,
  productVariant: string | null,
  businessDate: Date | null
): Promise<{ id: string; agency_comp_percent: number; advance_months: number }[] > {
  // Build query with strict precedence:
  // 1. Exact carrier_product_mapping_id
  // 2. Exact contract_level
  // 3. Age range match
  // 4. Exact term_years (if applicable)
  // 5. Exact product_variant (if applicable)
  
  const conditions: string[] = [
    'carrier_product_mapping_id = $1',
    'contract_level = $2',
  ];
  const values: any[] = [mappingId, contractLevel];
  let idx = 3;

  // Add Dynamic Date Matching (Historical Versioning Strictness)
  const refDate = businessDate ? businessDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
  conditions.push(`(effective_start_date <= $${idx} OR effective_start_date IS NULL)`);
  conditions.push(`(effective_end_date >= $${idx} OR effective_end_date IS NULL)`);
  values.push(refDate);
  idx++;

  // Age range — required for match precision
  if (clientAge !== null) {
    conditions.push(`min_age <= $${idx} AND max_age >= $${idx}`);
    values.push(clientAge);
    idx++;
  }

  // Term years — exact match or NULL (non-term products)
  if (termYears !== null) {
    conditions.push(`term_years = $${idx}`);
    values.push(termYears);
    idx++;
  } else {
    conditions.push(`term_years IS NULL`);
  }

  // Product variant — exact match or NULL
  if (productVariant !== null) {
    conditions.push(`product_variant = $${idx}`);
    values.push(productVariant);
    idx++;
  } else {
    conditions.push(`product_variant IS NULL`);
  }

  const { rows } = await client.query(
    `SELECT id, agency_comp_percent, advance_months
     FROM compensation_schedules
     WHERE ${conditions.join(' AND ')}`,
    values
  );

  return rows;
}

// ═══════════════════════════════════════════════════════
// MAIN ENGINE FUNCTION
// ═══════════════════════════════════════════════════════

export async function calculateCompensation(
  client: PoolClient,
  input: CompensationInput
): Promise<CompensationResult> {
  
  // Step 0: Base Input Validity
  if (input.annual_premium < 0 || input.agent_contract_level < 0 || (input.client_age !== null && input.client_age < 0)) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_commission_percent: AGENT_COMMISSION_PERCENT,
      agent_advance_months: AGENT_ADVANCE_MONTHS,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'INVALID_INPUT_COMBINATION',
    };
  }

  // Step 1: Resolve the carrier-product mapping
  const mapping = await resolveCarrierProductMapping(
    client, 
    input.carrier_id, 
    input.product_type
  );

  if (!mapping) {
    // No valid mapping → NEEDS_REVIEW, do not proceed silently
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_commission_percent: AGENT_COMMISSION_PERCENT,
      agent_advance_months: AGENT_ADVANCE_MONTHS,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'NO_MAPPING',
    };
  }

  // Step 2: Find matching schedule with strict deterministic precedence
  const matches = await findMatchingSchedule(
    client,
    mapping.id,
    input.agent_contract_level,
    input.client_age,
    input.term_years,
    input.product_variant,
    input.business_date
  );

  // Ambiguity guard: multiple matches → NEEDS_REVIEW
  if (matches.length > 1) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_commission_percent: AGENT_COMMISSION_PERCENT,
      agent_advance_months: AGENT_ADVANCE_MONTHS,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'AMBIGUOUS_SCHEDULE_MATCH',
    };
  }

  // No match → NEEDS_REVIEW
  if (matches.length === 0) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_commission_percent: AGENT_COMMISSION_PERCENT,
      agent_advance_months: AGENT_ADVANCE_MONTHS,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'NO_SCHEDULE_MATCH',
    };
  }

  // Step 3: Exactly one match — calculate
  const schedule = matches[0];
  const agencyCompPercent = Number(schedule.agency_comp_percent);
  const advanceMonths = schedule.advance_months;

  // Agency Gross Commission = Annual Premium × Agency Comp %
  const agencyGrossCommission = Math.round(input.annual_premium * (agencyCompPercent / 100) * 100) / 100;

  // Agent Commission = Annual Premium × 35% × (9 / 12)
  const agentCommissionAmount = Math.round(
    input.annual_premium * (AGENT_COMMISSION_PERCENT / 100) * (AGENT_ADVANCE_MONTHS / 12) * 100
  ) / 100;

  // Agency Net Override = Agency Gross - Agent Commission
  const agencyNetOverrideSpread = Math.round((agencyGrossCommission - agentCommissionAmount) * 100) / 100;

  return {
    comp_status: 'CALCULATED',
    matched_schedule_id: schedule.id,
    agency_comp_percent: agencyCompPercent,
    agency_gross_commission: agencyGrossCommission,
    agent_commission_percent: AGENT_COMMISSION_PERCENT,
    agent_advance_months: AGENT_ADVANCE_MONTHS,
    agent_commission_amount: agentCommissionAmount,
    agency_net_override_spread: agencyNetOverrideSpread,
    review_reason: null,
  };
}

// ═══════════════════════════════════════════════════════
// HELPER: Derive client age from DOB
// ═══════════════════════════════════════════════════════

export function calculateAgeFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const birthDate = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

// ═══════════════════════════════════════════════════════
// DRIFT RECONCILIATION HOOK
// ═══════════════════════════════════════════════════════

export async function reconcileCompensationAgainstSchedule(
  client: PoolClient,
  policyId: string
): Promise<{ is_divergent: boolean; diff?: any }> {
  // 1. Fetch live policy logic context
  const { rows: policyRows } = await client.query(
    `SELECT p.id, p.annual_premium, a.product_type, a.carrier_id, a.term_years, a.product_variant, p.agent_id,
            c.encrypted_dob, c.date_of_birth
     FROM policies p
     JOIN applications a ON p.application_id = a.id
     JOIN clients c ON p.client_id = c.id
     WHERE p.id = $1`,
    [policyId]
  );
  if (!policyRows.length) throw new Error("Policy not found for reconciliation");
  const p = policyRows[0];

  // 2. Determine agent's current contract level passively
  const { rows: agentRows } = await client.query(`SELECT contract_level FROM users WHERE id = $1`, [p.agent_id]);
  const contractLevel = agentRows[0]?.contract_level ? Number(agentRows[0].contract_level) : 100;

  // 3. Compute Age
  let age: number | null = null;
  if (p.encrypted_dob) {
    // Note: Calling app would need crypto decrypt, but keeping static math here for architectural check
    // We assume the stored table `policy_commissions` is what we compare against.
  } else if (p.date_of_birth) {
    age = calculateAgeFromDob(p.date_of_birth);
  }

  // If age cannot be determined, we pull it from the tracked compensation row to test math purely.
  const { rows: commRows } = await client.query(`SELECT * FROM policy_commissions WHERE policy_id = $1`, [policyId]);
  if (!commRows.length) throw new Error("Commission record not found for reconciliation");
  const compRecord = commRows[0];

  // 4. Re-calculate engine passively
  const input: CompensationInput = {
    carrier_id: p.carrier_id,
    product_type: p.product_type,
    annual_premium: Number(p.annual_premium),
    agent_contract_level: contractLevel,
    client_age: age, // might be null inherently if encrypted without DI decrypt access, but we'll run it
    term_years: p.term_years,
    product_variant: p.product_variant,
    business_date: compRecord.calculated_at ? new Date(compRecord.calculated_at) : null
  };

  const currentResult = await calculateCompensation(client, input);

  // 5. Compare physical spread
  const isDivergent = 
      Number(compRecord.agent_commission_amount) !== Number(currentResult.agent_commission_amount) ||
      Number(compRecord.agency_gross_commission) !== Number(currentResult.agency_gross_commission) ||
      compRecord.comp_status !== currentResult.comp_status;

  if (isDivergent) {
     return { 
       is_divergent: true, 
       diff: { stored: compRecord, recalculated: currentResult } 
     };
  }
  
  return { is_divergent: false };
}
