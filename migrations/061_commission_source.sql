-- Migration 061: Add commission_source column to policy_commissions
-- Tracks provenance of commission data: how the row's amounts were determined.
-- Historical imported rows from sold-sheet backfill are tagged SOLD_SHEET_IMPORTED.
-- Future engine-calculated rows default to COMP_ENGINE_CALCULATED.

-- 1. Add the column with a safe default for new engine-calculated rows
ALTER TABLE policy_commissions 
ADD COLUMN IF NOT EXISTS commission_source TEXT NOT NULL DEFAULT 'COMP_ENGINE_CALCULATED';

-- 2. Add CHECK constraint for allowed values
ALTER TABLE policy_commissions
ADD CONSTRAINT chk_commission_source CHECK (
    commission_source IN (
        'SOLD_SHEET_IMPORTED',
        'MANUAL_FINANCE_OVERRIDE', 
        'CARRIER_STATEMENT_IMPORTED',
        'COMP_ENGINE_CALCULATED'
    )
);

-- 3. Backfill: All existing production rows with UNKNOWN payout class came from the sold-sheet import.
-- These are the 235 rows from the locked backfill batch.
UPDATE policy_commissions 
SET commission_source = 'SOLD_SHEET_IMPORTED'
WHERE agent_payout_class = 'UNKNOWN'
  AND (is_test_data IS NULL OR is_test_data = false);

-- 4. Test rows also came from the import process, tag them too
UPDATE policy_commissions 
SET commission_source = 'SOLD_SHEET_IMPORTED'
WHERE is_test_data = true;

-- 5. Index for filtering by source
CREATE INDEX IF NOT EXISTS idx_policy_commissions_source 
ON policy_commissions(commission_source);

-- 6. Composite index for review queue filtering
CREATE INDEX IF NOT EXISTS idx_policy_commissions_review_source 
ON policy_commissions(comp_status, commission_source) 
WHERE is_test_data IS NOT TRUE;
