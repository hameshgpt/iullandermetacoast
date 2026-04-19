-- Migration: 002_carriers_schema_reconciliation.sql
-- Goal: Reconcile production schema with application timestamps and explicitly mark dead columns.

-- 1. Safely add timestamps
ALTER TABLE public.carriers 
ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL;

-- 2. Mark existing legacy columns gracefully
-- We explicitly do NOT drop these as per architectural decision (risk mitigation).
COMMENT ON COLUMN public.carriers.effective_date IS 'Deprecated: Superseded by carrier_product_mappings matrix.';
COMMENT ON COLUMN public.carriers.product_type IS 'Deprecated: Superseded by carrier_product_mappings matrix.';
