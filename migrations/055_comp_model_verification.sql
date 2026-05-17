-- Phase 55: Comp Model Verification
-- Add carrier_product_name to policy records for exact ledger lookups

ALTER TABLE public.policies ADD COLUMN carrier_product_name character varying(255);
ALTER TABLE public.policy_commissions ADD COLUMN carrier_product_name character varying(255);
