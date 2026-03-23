import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

// Deterministic status transitions 
export const IMPORT_STATUSES = ['PENDING', 'PROCESSING', 'RECONCILIATION_REQUIRED', 'CLEARED', 'FAILED'] as const;
export const ROW_MATCH_STATUSES = ['PENDING', 'EXACT_MATCH', 'FUZZY_MATCH', 'MANUAL_MATCH', 'DISCARDED'] as const;

export const createCarrierImportSchema = z.object({
  carrier_id: z.string().uuid(),
  file_name: z.string().min(1)
});

export const manualRowMatchSchema = z.object({
  policy_id: z.string().uuid(),
  match_notes: z.string().optional()
});

export const discardRowSchema = z.object({
  discard_reason: z.string().min(1)
});

export const carrierImportListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.enum(IMPORT_STATUSES).optional(),
  carrierId: z.string().uuid().optional()
});

export type CreateCarrierImportInput = z.infer<typeof createCarrierImportSchema>;
export type ManualRowMatchInput = z.infer<typeof manualRowMatchSchema>;
export type DiscardRowInput = z.infer<typeof discardRowSchema>;
export type CarrierImportListFilters = z.infer<typeof carrierImportListQuerySchema>;

// Abstract representations of DB structs
export type CarrierImportRowDto = {
  id: string;
  import_id: string;
  carrier_id: string;
  row_hash: string;
  raw_data: Record<string, any>;
  parsed_first_name: string | null;
  parsed_last_name: string | null;
  parsed_policy_number: string | null;
  parsed_annual_premium: number | null;
  parsed_status: string | null;
  parsed_effective_date: string | null;
  match_status: typeof ROW_MATCH_STATUSES[number];
  matched_application_id: string | null;
  matched_policy_id: string | null;
  created_at: string;
};

export type CarrierImportDto = {
  id: string;
  carrier_id: string;
  uploaded_by_id: string;
  filename: string;
  status: typeof IMPORT_STATUSES[number];
  total_records: number;
  matched_records: number;
  unmatched_records: number;
  upload_date: string;
  completed_at: string | null;
};
