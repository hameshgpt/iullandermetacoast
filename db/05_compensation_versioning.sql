-- 05_compensation_versioning.sql

-- 1. Add Explicit Reporting Indexes to prevent table scans
CREATE INDEX IF NOT EXISTS idx_policy_comms_perf ON policy_commissions(agent_id, comp_status, calculated_at);
CREATE INDEX IF NOT EXISTS idx_policy_comms_dt ON policy_commissions(calculated_at);
CREATE INDEX IF NOT EXISTS idx_policy_comms_pol ON policy_commissions(policy_id);

-- 2. Add Effective Dates to compensation_schedules for non-destructive versioning
ALTER TABLE compensation_schedules ADD COLUMN IF NOT EXISTS effective_start_date DATE;
ALTER TABLE compensation_schedules ADD COLUMN IF NOT EXISTS effective_end_date DATE;

-- 3. Update existing active schedules to have a start date so math isn't broken for currently seeded grids
UPDATE compensation_schedules
SET effective_start_date = '2025-01-01'
WHERE effective_start_date IS NULL;

ALTER TABLE compensation_schedules
ALTER COLUMN effective_start_date SET DEFAULT CURRENT_DATE;
