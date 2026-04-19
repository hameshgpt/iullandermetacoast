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

const emptyToNull = (val: any) => val === '' ? null : val;
const numOrNull = (val: any) => val === '' ? null : (val !== null && val !== undefined ? Number(val) : null);

export const createScheduleSchema = z.object({
  carrier_product_mapping_id: z.string().uuid(),
  contract_level: z.number().min(0).max(100),
  min_age: z.preprocess(numOrNull, z.number().min(0).max(150).nullable().optional()),
  max_age: z.preprocess(numOrNull, z.number().min(0).max(150).nullable().optional()),
  term_years: z.preprocess(numOrNull, z.number().min(1).nullable().optional()),
  product_variant: z.preprocess(emptyToNull, z.string().nullable().optional()),
  agency_comp_percent: z.number().min(0).max(200),
  advance_months: z.number().min(0).max(12),
  effective_start_date: z.preprocess(emptyToNull, z.string().optional()),
  effective_end_date: z.preprocess(emptyToNull, z.string().nullable().optional()),
  is_active: z.boolean().default(true),
});

export const updateScheduleSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean().optional(),
  effective_end_date: z.preprocess(emptyToNull, z.string().nullable().optional()),
});
