const { createApplicationSchema } = require('../lib/validators/applications');

try {
   // Test payload from a scenario where UI left state messy
   const stalePayload = {
       client_id: "00000000-0000-0000-0000-000000000000",
       carrier_id: "11111111-1111-1111-1111-111111111111",
       product_type: "IUL",
       monthly_premium: 100,
       payment_timing: "PAID_TODAY",
       term_years: 20, // Stale piece of info from earlier UI toggle
       product_variant: "STANDARD" // Stale piece
   };

   createApplicationSchema.parse(stalePayload);
   console.log("❌ FAILED: Schema mistakenly permitted invalid stale fields.");
} catch(e: any) {
   const errors = e.issues.map((i: any) => i.message);
   if (errors.includes('term_years must be null/omitted for non-TERM products.') && 
       errors.includes('product_variant must be null/omitted for this product type.')) {
       console.log("✅ SUCCESS: Schema caught the stale UI payload dynamically and aggressively.");
   } else {
       console.log("❌ FAILED: Unexpected error.", e);
   }
}
