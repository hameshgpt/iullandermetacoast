import { z } from 'zod';

const leadSchema = z.object({
    first_name: z.string().trim().min(1, 'First name is required'),
    last_name: z.string().trim().min(1, 'Last name is required'),
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    phone: z.string().transform(v => {
        const noDecimals = v.split('.')[0] || '';
        return noDecimals.replace(/\D/g, '');
    }).superRefine((digits, ctx) => {
        if (digits.length === 10) return;
        if (digits.length === 11 && digits.startsWith('1')) return;
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid 10-digit US phone number' });
    }).transform(digits => {
        if (digits.length === 10) return `+1${digits}`;
        return `+${digits}`;
    }),
    state: z.string().trim().toUpperCase().length(2, 'State must be 2 letters').optional(),
    primary_interest: z.string().trim().optional(),
    tcpa: z.boolean().optional().default(true),
    utm_source: z.string().optional(),
    source: z.string().optional().default('meta'),
    timestamp: z.string().optional()
});

console.log("=== Valid Payload ===");
console.log(leadSchema.safeParse({ first_name: "  Alex  ", last_name: "Smith ", email: " ALEX@example.COM ", phone: " (555) 123-4567 " }));

console.log("\n=== Invalid Phone ===");
console.log(leadSchema.safeParse({ first_name: "Alex", last_name: "Smith", email: "alex@example.com", phone: "555-123" }));

