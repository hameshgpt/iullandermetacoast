import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

// Deterministic status transitions 
export const IMPORT_STATUSES = ['PENDING', 'PROCESSING', 'RECONCILIATION_REQUIRED', 'CLEARED', 'FAILED'] as const;
export const ROW_MATCH_STATUSES = ['PENDING', 'EXACT_MATCH', 'FUZZY_MATCH', 'MANUAL_MATCH', 'DISCARDED'] as const;

export const createCarrierImportSchema = z.object({
  carrier_id: z.string().uuid(),
  file_name: z.string().min(1),
  storage_key: z.string().min(1),
  statement_date: z.string().optional()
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
  carrier_import_id: string;
  row_hash: string;
  raw_data: Record<string, any>;
  extracted_policy_number: string | null;
  extracted_premium: number | null;
  extracted_commission: number | null;
  match_status: typeof ROW_MATCH_STATUSES[number];
  matched_policy_id: string | null;
  matched_commission_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CarrierImportDto = {
  id: string;
  carrier_id: string;
  uploaded_by_user_id: string;
  file_name: string;
  storage_key: string;
  statement_date: string | null;
  status: typeof IMPORT_STATUSES[number];
  total_rows: number;
  matched_rows: number;
  unmatched_rows: number;
  created_at: string;
  updated_at: string;
};
