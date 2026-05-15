-- Phase 26: Exception Operations and Repairs

CREATE TABLE IF NOT EXISTS public.operator_repair_actions (
    id UUID PRIMARY KEY,
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_entity_type TEXT NOT NULL CHECK (target_entity_type IN (
        'APPLICATION',
        'CARRIER_CASE_REQUIREMENT',
        'CARRIER_UPDATE_EVENT',
        'PAYOUT_BATCH',
        'PAYOUT_BATCH_ITEM',
        'DISBURSEMENT',
        'CASH_RECONCILIATION_ENTRY',
        'JOB_QUEUE',
        'AUTOMATION_RUN',
        'WORKFLOW_SEQUENCE_ENROLLMENT',
        'DOCUMENT',
        'TASK'
    )),
    target_entity_id UUID NOT NULL,
    repair_type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (
        'STARTED',
        'SUCCEEDED',
        'FAILED',
        'NOOP'
    )),
    requested_by_user_id UUID NOT NULL REFERENCES public.users(id),
    note TEXT NOT NULL,
    before_snapshot JSONB NULL,
    after_snapshot JSONB NULL,
    result_payload JSONB NULL,
    error_message TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_operator_repair_actions_target ON public.operator_repair_actions(target_entity_type, target_entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_operator_repair_actions_status ON public.operator_repair_actions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_operator_repair_actions_user ON public.operator_repair_actions(requested_by_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_operator_repair_actions_org ON public.operator_repair_actions(organization_id, created_at DESC);

ALTER TABLE public.operator_repair_actions OWNER TO neondb_owner;
