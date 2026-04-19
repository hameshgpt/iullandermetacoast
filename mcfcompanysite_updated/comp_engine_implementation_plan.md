# Compensation Engine Fix: Product-Specific Agency Gross + Internal Agent Payout Logic

This plan strictly implements the required compensation updates to accurately represent both agency gross commission and internal agent payouts.

## User Review Required
> [!IMPORTANT]
> - Ensure you agree with handling scenarios where `calculateCompensation` returns an error as purely indeterminate rather than divergent. 
> - The proof report will be automatically generated and appended once this structure is executed.

## Proposed Changes

### `lib/services/compensation.engine.ts`

- **[MODIFY] `lib/services/compensation.engine.ts`**
  - **Reconciliation Engine Block**: Currently, when `reconcileCompensationAgainstSchedule` receives `currentResult.comp_status === 'NEEDS_REVIEW'` with `review_reason` showing a missing schedule, it generates a false divergence. It will be updated to return:
    - `status: 'INDETERMINATE'`
    - `is_divergent: false`
    - `reason: 'AGENCY_SCHEDULE_RECONCILIATION_UNAVAILABLE'` (or missing mapping variation)
  - **Re-Verification of Gross Commission Calculation**: Code already calculates `agencyCompPercent = Number(agencyTopSchedule.agency_comp_percent)`. The calculation block will be preserved and double-checked against the expected 145/125/73 dynamics during testing. The existing internal base rates (35, 25, 20) are verified as correctly returning fixed ratios, and the 0.75 percentage modifier for agent commission amount computation will remain active.
  
### `scripts/generate_proof_report.ts`

- **[NEW] `scripts/generate_proof_report.ts`**
  - A script designed to extract specific database records: 
    - Standard product at 145 agency comp.
    - Graded / Non-Standard product with lower agency comp. 
    - GI product.
  - Run `calculateCompensation` manually for dummy $100 premium instances to fulfill requirements.
  - Evaluate at least 2 real persisted database commission sets against the new outputs.
  - Will output a final verification report that will be delivered in the completion message.

## Verification Plan

### Automated Tests
- N/A

### Manual Verification
1. I will execute `npx ts-node scripts/generate_proof_report.ts`.
2. Produce the exact format requested:
   - One worked $100 premium for STANDARD @ 145
   - One worked $100 premium for GRADED @ 125
   - One worked $100 premium for GI @ 73
   - Real persisted record A (Standard)
   - Real persisted record B (Non-Standard)
   - Fully calculated output log showing perfect match on recalculation.
