import { createUnifiedDealSchema } from './lib/validators/deals';
import { createMappingSchema, createScheduleSchema } from './lib/validators/compensation-admin';

console.log("=== DEAL CANONICAL ===");
const dealInput = {
    client: {
        first_name: "Test",
        last_name: "Tester",
        state: "CA",
        status: "ACTIVE"
    },
    application: {
        carrier_id: "38dc3d01-2089-49f8-af09-85803d40fba8",
        product_type: "TERM",
        term_years: 10,
        monthly_premium: 50.00,
        payment_timing: "PAID_TODAY"
    }
};
const resDeal = createUnifiedDealSchema.safeParse(dealInput);
console.log("DEAL valid?", resDeal.success);
if (!resDeal.success) console.dir(resDeal.error.format(), {depth:null});

console.log("\n=== MAPPING CANONICAL ===");
const mapInput = {
    carrier_id: "38dc3d01-2089-49f8-af09-85803d40fba8",
    crm_product_type: "TERM",
    schedule_product_code: "12345"
};
const resMap = createMappingSchema.safeParse(mapInput);
console.log("MAP valid?", resMap.success);
if (!resMap.success) console.dir(resMap.error.format(), {depth:null});

console.log("\n=== SCHEDULE CANONICAL ===");
const schedInput = {
    carrier_product_mapping_id: "00000000-0000-0000-0000-000000000000",
    contract_level: 100,
    agency_comp_percent: 100,
    advance_months: 9
};
const resSched = createScheduleSchema.safeParse(schedInput);
console.log("SCHED valid?", resSched.success);
if (!resSched.success) console.dir(resSched.error.format(), {depth:null});
