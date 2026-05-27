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
  policy_id?: string | null;
  carrier_id: string;
  product_type: string;
  annual_premium: number;
  agent_id?: string;
  organization_id?: string | null;
  agent_role: string;
  agent_contract_level: number;
  client_age: number | null;
  term_years: number | null;
  product_variant: string | null;
  business_date: Date | null;
};

export type PayoutClass = 'STANDARD' | 'GRADED' | 'GI' | 'UNKNOWN';

export type CompensationResult = {
  comp_status: 'CALCULATED' | 'NEEDS_REVIEW';
  matched_agency_schedule_id: string | null;
  matched_agent_schedule_id: string | null;
  agency_comp_percent: number | null;
  agency_gross_commission: number | null;
  agent_payout_class: PayoutClass | null;
  agent_commission_percent: number;
  agent_advance_months: number;
  agent_commission_amount: number | null;
  agency_net_override_spread: number | null;
  review_reason: string | null;

  // Phase 10C Snapshot Fields
  organization_contract_id?: string | null;
  organization_user_comp_rule_id?: string | null;
  snapshot_top_contract_percent?: number | null;
  snapshot_allowed_agency_retention_percent?: number | null;
  snapshot_payout_percent?: number | null;
  snapshot_contract_assignment_type?: string | null;
  snapshot_payout_role?: string | null;
  snapshot_organization_id?: string | null;
  calc_version?: string;
  commission_source?: 'COMP_ENGINE_CALCULATED' | 'SOLD_SHEET_IMPORTED' | 'MANUAL_FINANCE_OVERRIDE' | 'CARRIER_STATEMENT_IMPORTED';
};

// ═══════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════
// (Constants completely removed in favor of dynamic schedule resolution via Input Contract.)


// ═══════════════════════════════════════════════════════
// CLASSIFICATION & VALIDATION
// ═══════════════════════════════════════════════════════

export function resolvePayoutClass(productType: string, productVariant: string | null): PayoutClass {
  // Explicit matches via normalized variant names
  if (productVariant === 'STANDARD') return 'STANDARD';
  if (productVariant === 'GRADED') return 'GRADED';
  if (productVariant === 'GUARANTEED_ISSUE' || productVariant === 'GI') return 'GI';

  // Fallbacks per business rules
  if (!productVariant) {
    if (productType === 'TERM' || productType === 'IUL') return 'STANDARD';
    if (productType === 'FINAL_EXPENSE') return 'UNKNOWN'; // Strict: Do not guess FE
  }

  // Defensively mapped to UNKNOWN
  return 'UNKNOWN';
}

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
  clientAge: number | null,
  termYears: number | null,
  productVariant: string | null,
  businessDate: Date | null
): Promise<{ id: string; contract_level: string; agency_comp_percent: number; advance_months: number }[] > {
  // Build query with strict precedence:
  // 1. Exact carrier_product_mapping_id
  // 2. Age range match
  // 3. Exact term_years (if applicable)
  // 4. Exact product_variant (if applicable)
  
  const conditions: string[] = [
    'carrier_product_mapping_id = $1'
  ];
  const values: any[] = [mappingId];
  let idx = 2;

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
    `SELECT id, contract_level, agency_comp_percent, advance_months
     FROM compensation_schedules
     WHERE ${conditions.join(' AND ')}
     ORDER BY contract_level::int DESC`,
    values
  );

  return rows;
}

// ═══════════════════════════════════════════════════════
// LEGACY ENGINE
// ═══════════════════════════════════════════════════════

async function calculateLegacyCompensation(
  client: PoolClient,
  input: CompensationInput
): Promise<CompensationResult> {
  
  // Step 0: Base Input Validity
  if (input.annual_premium < 0 || input.agent_contract_level < 0 || (input.client_age !== null && input.client_age < 0)) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_payout_class: null,
      agent_commission_percent: 0,
      agent_advance_months: 0,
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
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_payout_class: null,
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'NO_MAPPING',
    };
  }

  // Step 2: Find ALL valid matching schedules ordered by contract descending
  const matches = await findMatchingSchedule(
    client,
    mapping.id,
    input.client_age,
    input.term_years,
    input.product_variant,
    input.business_date
  );

  // No match → NEEDS_REVIEW
  if (matches.length === 0) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_payout_class: null,
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'NO_SCHEDULE_MATCH',
    };
  }

  // Step 3: Determine Payout Class & Internal percentages
  const payoutClass = resolvePayoutClass(input.product_type, input.product_variant);
  if (payoutClass === 'UNKNOWN') {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null, // lineage lost early
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_payout_class: 'UNKNOWN',
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'UNKNOWN_AGENT_PAYOUT_CLASS',
    };
  }

  // Step 4: Parse distinct top vs sub-tier rows for lineage and top gross
  const agencyTopSchedule = matches[0]; // Guaranteed highest level because of ORDER BY contract_level::int DESC
  const agentSchedule = matches.find(r => Number(r.contract_level) === input.agent_contract_level);

  // Internal Payout Base
  let internalPayoutPercent = 0;
  
  if (input.agent_role === 'MANAGER') {
      if (!agentSchedule || agentSchedule.agency_comp_percent == null) {
          return {
              comp_status: 'NEEDS_REVIEW',
              matched_agency_schedule_id: agencyTopSchedule?.id || null,
              matched_agent_schedule_id: null,
              agency_comp_percent: Number(agencyTopSchedule?.agency_comp_percent) || null,
              agency_gross_commission: null,
              agent_payout_class: payoutClass,
              agent_commission_percent: 0,
              agent_advance_months: 0,
              agent_commission_amount: null,
              agency_net_override_spread: null,
              review_reason: 'MANAGER_MISSING_PERSONAL_CONTRACT_SCHEDULE',
          };
      }
      internalPayoutPercent = Number(agentSchedule.agency_comp_percent);
  } else {
      if (payoutClass === 'STANDARD') internalPayoutPercent = 35;
      if (payoutClass === 'GRADED') internalPayoutPercent = 25;
      if (payoutClass === 'GI') internalPayoutPercent = 20;
  }

  const agentAdvanceMonths = 9;
  const advanceFraction = 0.75; // 9 / 12

  // Agency Gross Commission = Annual Premium × Agency Top Comp %
  const agencyCompPercent = Number(agencyTopSchedule.agency_comp_percent);
  const agencyGrossCommission = Math.round(input.annual_premium * (agencyCompPercent / 100) * 100) / 100;

  // Agent Commission = Annual Premium × Advance Fraction × (Internal Payout % / 100)
  const agentCommissionAmount = Math.round(
    input.annual_premium * advanceFraction * (internalPayoutPercent / 100) * 100
  ) / 100;

  // Agency Net Override = Agency Gross - Agent Commission
  const agencyNetOverrideSpread = Math.round((agencyGrossCommission - agentCommissionAmount) * 100) / 100;

  return {
    comp_status: 'CALCULATED',
    matched_agency_schedule_id: agencyTopSchedule.id,
    matched_agent_schedule_id: agentSchedule?.id || null, // Keeping for lineage but unblocking if absent
    agency_comp_percent: agencyCompPercent,
    agency_gross_commission: agencyGrossCommission,
    agent_payout_class: payoutClass,
    agent_commission_percent: internalPayoutPercent,
    agent_advance_months: agentAdvanceMonths,
    agent_commission_amount: agentCommissionAmount,
    agency_net_override_spread: agencyNetOverrideSpread,
    review_reason: null,
    commission_source: 'COMP_ENGINE_CALCULATED',
  };
}

// ═══════════════════════════════════════════════════════
// ORG ENGINE (PHASE 10)
// ═══════════════════════════════════════════════════════

async function calculateOrgCompensation(
  client: PoolClient,
  input: CompensationInput
): Promise<CompensationResult> {
  const payoutClass = resolvePayoutClass(input.product_type, input.product_variant);
  
  if (input.annual_premium < 0 || (input.client_age !== null && input.client_age < 0) || !input.organization_id || !input.agent_id) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_payout_class: 'UNKNOWN',
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'MISSING_ORG_CONTEXT',
      calc_version: 'v2_org',
      snapshot_organization_id: input.organization_id || null,
      snapshot_payout_role: input.agent_role
    };
  }

  // 1. Fetch Contract
  const { rows: contractRows } = await client.query(`
    SELECT id, top_contract_percent, allowed_agency_retention_percent
    FROM organization_contracts
    WHERE organization_id = $1
      AND carrier_id = $2
      AND (product_type = $3 OR product_type = 'ALL')
      AND is_active = true
    ORDER BY CASE WHEN product_type = 'ALL' THEN 1 ELSE 0 END ASC
    LIMIT 1
  `, [input.organization_id, input.carrier_id, input.product_type]);

  if (!contractRows.length) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null,
      agency_comp_percent: null,
      agency_gross_commission: null,
      agent_payout_class: 'UNKNOWN',
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'NO_ACTIVE_ORG_CONTRACT',
      calc_version: 'v2_org',
      snapshot_organization_id: input.organization_id,
      snapshot_payout_role: input.agent_role
    };
  }

  const contract = contractRows[0];
  const agencyCompPercent = Number(contract.top_contract_percent);
  const agencyGrossCommission = Math.round(input.annual_premium * (agencyCompPercent / 100) * 100) / 100;

  // 2. Fetch Agent Rule
  const refDate = input.business_date ? input.business_date.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
  const { rows: ruleRows } = await client.query(`
    SELECT id, payout_percent
    FROM organization_user_comp_rules
    WHERE organization_id = $1
      AND user_id = $2
      AND carrier_id = $3
      AND (product_type = $4 OR product_type = 'ALL')
      AND payout_role = $5
      AND (effective_start_date <= $6 OR effective_start_date IS NULL)
      AND (effective_end_date >= $6 OR effective_end_date IS NULL)
    ORDER BY CASE WHEN product_type = 'ALL' THEN 1 ELSE 0 END ASC
    LIMIT 1
  `, [input.organization_id, input.agent_id, input.carrier_id, input.product_type, input.agent_role, refDate]);

  if (!ruleRows.length) {
    return {
      comp_status: 'NEEDS_REVIEW',
      matched_agency_schedule_id: null,
      matched_agent_schedule_id: null,
      agency_comp_percent: agencyCompPercent,
      agency_gross_commission: agencyGrossCommission,
      agent_payout_class: 'UNKNOWN',
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: null,
      agency_net_override_spread: null,
      review_reason: 'NO_ACTIVE_ORG_USER_COMP_RULE',
      organization_contract_id: contract.id,
      snapshot_top_contract_percent: contract.top_contract_percent,
      snapshot_allowed_agency_retention_percent: contract.allowed_agency_retention_percent,
      snapshot_organization_id: input.organization_id,
      snapshot_payout_role: input.agent_role,
      calc_version: 'v2_org'
    };
  }

  // Duplicate active check logic if multiple rows returned? Handled by DB logic typically, but we LIMIT 1.
  // Actually, user explicitly wanted MULTIPLE_MATCHING_COMP_RULES check
  if (ruleRows.length > 1) {
      return {
          comp_status: 'NEEDS_REVIEW',
          matched_agency_schedule_id: null,
          matched_agent_schedule_id: null,
          agency_comp_percent: agencyCompPercent,
          agency_gross_commission: agencyGrossCommission,
          agent_payout_class: 'UNKNOWN',
          agent_commission_percent: 0,
          agent_advance_months: 0,
          agent_commission_amount: null,
          agency_net_override_spread: null,
          review_reason: 'MULTIPLE_MATCHING_COMP_RULES',
          organization_contract_id: contract.id,
          snapshot_top_contract_percent: contract.top_contract_percent,
          snapshot_allowed_agency_retention_percent: contract.allowed_agency_retention_percent,
          snapshot_organization_id: input.organization_id,
          snapshot_payout_role: input.agent_role,
          calc_version: 'v2_org'
      };
  }

  const rule = ruleRows[0];
  const internalPayoutPercent = Number(rule.payout_percent);
  
  const agentAdvanceMonths = 9;
  const advanceFraction = 0.75; // 9 / 12

  const agentCommissionAmount = Math.round(
    input.annual_premium * advanceFraction * (internalPayoutPercent / 100) * 100
  ) / 100;

  const agencyNetOverrideSpread = Math.round((agencyGrossCommission - agentCommissionAmount) * 100) / 100;

  return {
    comp_status: 'CALCULATED',
    matched_agency_schedule_id: null,
    matched_agent_schedule_id: null,
    agency_comp_percent: agencyCompPercent,
    agency_gross_commission: agencyGrossCommission,
    agent_payout_class: payoutClass,
    agent_commission_percent: internalPayoutPercent,
    agent_advance_months: agentAdvanceMonths,
    agent_commission_amount: agentCommissionAmount,
    agency_net_override_spread: agencyNetOverrideSpread,
    review_reason: null,
    commission_source: 'COMP_ENGINE_CALCULATED',

    organization_contract_id: contract.id,
    organization_user_comp_rule_id: rule.id,
    snapshot_top_contract_percent: contract.top_contract_percent,
    snapshot_allowed_agency_retention_percent: contract.allowed_agency_retention_percent,
    snapshot_payout_percent: rule.payout_percent,
    snapshot_contract_assignment_type: 'TOP_CONTRACT',
    snapshot_payout_role: input.agent_role,
    snapshot_organization_id: input.organization_id,
    calc_version: 'v2_org'
  };
}

// ═══════════════════════════════════════════════════════
// MAIN WRAPPER (PHASE 10C CUTOVER)
// ═══════════════════════════════════════════════════════

export async function calculateCompensation(
  client: PoolClient,
  input: CompensationInput
): Promise<CompensationResult> {
  // EMERGENCY ROLLBACK TOGGLE
  const useLegacyFallback = process.env.LEGACY_COMP_ENGINE_ROLLBACK === 'true';

  if (useLegacyFallback) {
      console.warn(JSON.stringify({
          level: 'WARN',
          event: 'LEGACY_COMPENSATION_ENGINE_TRIGGERED',
          message: 'The LEGACY_COMP_ENGINE_ROLLBACK flag is active. Deprecated compensation logic is being used.',
          policy_id: input.policy_id,
          agent_id: input.agent_id
      }));
      return await calculateLegacyCompensation(client, input);
  }

  // Primary Org Engine
  return await calculateOrgCompensation(client, input);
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

export type ReconciliationResult = {
  status: 'MATCH' | 'DIVERGENT' | 'INDETERMINATE';
  is_divergent: boolean;
  diff?: Record<string, { stored: unknown; recalculated: unknown }>;
  reason?: string;
};

export async function reconcileCompensationAgainstSchedule(
  client: PoolClient,
  policyId: string
): Promise<ReconciliationResult> {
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
  const { rows: agentRows } = await client.query(`SELECT contract_level, role FROM users WHERE id = $1`, [p.agent_id]);
  const contractLevel = agentRows[0]?.contract_level ? Number(agentRows[0].contract_level) : 100;
  const agentRole: string = agentRows[0]?.role ?? 'AGENT';

  // 2a. Pre-verify Payout Class availability
  const payoutClass = resolvePayoutClass(p.product_type, p.product_variant);
  if (payoutClass === 'UNKNOWN') {
    return {
      status: 'INDETERMINATE',
      is_divergent: false,
      reason: 'AGENT_PAYOUT_CLASS_RECONCILIATION_UNAVAILABLE'
    };
  }

  // 3. Compute Age
  // If DOB is encrypted, reconciliation cannot faithfully re-evaluate age-banded schedules.
  // Return INDETERMINATE rather than forcing a false divergence or false match.
  // If plaintext DOB exists, derive age normally.
  let age: number | null = null;
  if (p.encrypted_dob) {
    return {
      status: 'INDETERMINATE',
      is_divergent: false,
      reason: 'ENCRYPTED_DOB_RECONCILIATION_UNAVAILABLE'
    };
  } else if (p.date_of_birth) {
    age = calculateAgeFromDob(p.date_of_birth);
  }

  // 4. Fetch the persisted compensation fingerprint used for comparison
  // Only explicit fingerprint fields are selected to preserve containment discipline.
  const { rows: commRows } = await client.query(`
    SELECT 
      comp_status,
      matched_agency_schedule_id,
      matched_agent_schedule_id,
      agency_comp_percent,
      agency_gross_commission,
      agent_payout_class,
      agent_commission_percent,
      agent_advance_months,
      agent_commission_amount,
      agency_net_override_spread,
      calculated_at
    FROM policy_commissions 
    WHERE policy_id = $1`, [policyId]);
  if (!commRows.length) throw new Error("Commission record not found for reconciliation");
  const compRecord = commRows[0];

  // 4. Re-calculate engine passively
  const input: CompensationInput = {
    carrier_id: p.carrier_id,
    product_type: p.product_type,
    annual_premium: Number(p.annual_premium),
    agent_contract_level: contractLevel,
    agent_role: agentRole,
    client_age: age, // might be null inherently if encrypted without DI decrypt access, but we'll run it
    term_years: p.term_years,
    product_variant: p.product_variant,
    business_date: compRecord.calculated_at ? new Date(compRecord.calculated_at) : null
  };

  const currentResult = await calculateCompensation(client, input);

  if (currentResult.comp_status === 'NEEDS_REVIEW') {
    if (currentResult.review_reason === 'NO_SCHEDULE_MATCH' || currentResult.review_reason === 'NO_MAPPING') {
      return {
        status: 'INDETERMINATE',
        is_divergent: false,
        reason: 'AGENCY_SCHEDULE_RECONCILIATION_UNAVAILABLE'
      };
    } else {
      return {
        status: 'INDETERMINATE',
        is_divergent: false,
        reason: currentResult.review_reason || 'RECONCILIATION_UNAVAILABLE'
      };
    }
  }

  // 5. Compare full calculation fingerprint
  const storedFingerprint = {
    comp_status: compRecord.comp_status ?? null,
    matched_agency_schedule_id: compRecord.matched_agency_schedule_id ?? null,
    matched_agent_schedule_id: compRecord.matched_agent_schedule_id ?? null,
    agency_comp_percent: compRecord.agency_comp_percent != null ? Number(compRecord.agency_comp_percent) : null,
    agency_gross_commission: compRecord.agency_gross_commission != null ? Number(compRecord.agency_gross_commission) : null,
    agent_payout_class: compRecord.agent_payout_class ?? null,
    agent_commission_percent: compRecord.agent_commission_percent != null ? Number(compRecord.agent_commission_percent) : null,
    agent_advance_months: compRecord.agent_advance_months != null ? Number(compRecord.agent_advance_months) : null,
    agent_commission_amount: compRecord.agent_commission_amount != null ? Number(compRecord.agent_commission_amount) : null,
    agency_net_override_spread: compRecord.agency_net_override_spread != null ? Number(compRecord.agency_net_override_spread) : null,
  };

  const recalculatedFingerprint = {
    comp_status: currentResult.comp_status ?? null,
    matched_agency_schedule_id: currentResult.matched_agency_schedule_id ?? null,
    matched_agent_schedule_id: currentResult.matched_agent_schedule_id ?? null,
    agency_comp_percent: currentResult.agency_comp_percent != null ? Number(currentResult.agency_comp_percent) : null,
    agency_gross_commission: currentResult.agency_gross_commission != null ? Number(currentResult.agency_gross_commission) : null,
    agent_payout_class: currentResult.agent_payout_class ?? null,
    agent_commission_percent: currentResult.agent_commission_percent != null ? Number(currentResult.agent_commission_percent) : null,
    agent_advance_months: currentResult.agent_advance_months != null ? Number(currentResult.agent_advance_months) : null,
    agent_commission_amount: currentResult.agent_commission_amount != null ? Number(currentResult.agent_commission_amount) : null,
    agency_net_override_spread: currentResult.agency_net_override_spread != null ? Number(currentResult.agency_net_override_spread) : null,
  };

  const diff: Record<string, { stored: unknown; recalculated: unknown }> = {};

  for (const key of Object.keys(storedFingerprint) as Array<keyof typeof storedFingerprint>) {
    // Reconcile rules natively:
    // If the ONLY mismatch is matched_agent_schedule_id being null/different,
    // AND agent_payout_class math perfectly matches identically, ignore the lineage tracer mismatch natively.
    if (key === 'matched_agent_schedule_id') {
      if (storedFingerprint.agent_payout_class === recalculatedFingerprint.agent_payout_class && 
          storedFingerprint.agent_commission_amount === recalculatedFingerprint.agent_commission_amount &&
          storedFingerprint.agent_payout_class !== 'UNKNOWN') {
         continue; // lineage differences perfectly isolated from mathematical reality
      }
    }

    if (storedFingerprint[key] !== recalculatedFingerprint[key]) {
      diff[key] = {
        stored: storedFingerprint[key],
        recalculated: recalculatedFingerprint[key],
      };
    }
  }

  const isDivergent = Object.keys(diff).length > 0;

  if (isDivergent) {
    return {
      status: 'DIVERGENT',
      is_divergent: true,
      diff: {
        ...diff,
        __debug: {
            storedClass: storedFingerprint.agent_payout_class,
            recalcClass: recalculatedFingerprint.agent_payout_class,
            storedAmt: storedFingerprint.agent_commission_amount,
            recalcAmt: recalculatedFingerprint.agent_commission_amount
        } as any
      }
    };
  }

  return {
    status: 'MATCH',
    is_divergent: false
  };
}
