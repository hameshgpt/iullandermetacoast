import { z } from 'zod';

export const createMappingSchema = z.object({
  carrier_id: z.string().uuid(),
  crm_product_type: z.string().min(1),
  schedule_product_code: z.string().min(1),
});

export const updateMappingSchema = z.object({
  id: z.string().uuid(),
  schedule_product_code: z.string().min(1).optional(),
});

export const createScheduleSchema = z.object({
  carrier_product_mapping_id: z.string().uuid(),
  contract_level: z.number().min(0).max(100),
  min_age: z.number().min(0).max(150).nullable().optional(),
  max_age: z.number().min(0).max(150).nullable().optional(),
  term_years: z.number().min(1).nullable().optional(),
  product_variant: z.string().nullable().optional(),
  agency_comp_percent: z.number().min(0).max(200),
  advance_months: z.number().min(0).max(12),
  effective_start_date: z.string().optional(),
  effective_end_date: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export const updateScheduleSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean().optional(),
  effective_end_date: z.string().nullable().optional(),
});
