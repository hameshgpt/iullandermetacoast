import { createUnifiedDealSchema } from './lib/validators/deals';

const payload = {
    client: {
        first_name: "Test",
        last_name: "Kaleb",
        phone: "9998887777",
        state: "CA",
        source: "WEBSITE"
    },
    application: {
        carrier_id: "e33d4ea9-cb95-4633-85ee-6d2bb8d58e79",
        product_type: "TERM",
        monthly_premium: 100,
        payment_timing: "PAID_TODAY",
        existing_carrier_name: "Test Carrier",
        product_variant: "STANDARD"
    },
    policy: {
        policy_number: "TEST-123",
        effective_date: "2026-05-01",
        placed_date: "2026-05-01"
    }
};

const result = createUnifiedDealSchema.safeParse(payload);
if (!result.success) {
    console.log("Validation Failed:", result.error.flatten());
} else {
    console.log("Validation Succeeded!");
}
