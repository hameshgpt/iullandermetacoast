const { z } = require('zod');
const d = z.object({
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});
const dash = d.extend({ targetUserId: z.string().uuid().optional() });

const p = dash.safeParse({ dateRange: 'mtd' });
console.log(p.success ? "SUCCESS" : p.error);
console.log(p.data);
