"use strict";
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.commissionListQuerySchema = exports.updateCommissionSchema = void 0;
exports.scrubCommissionForAgent = scrubCommissionForAgent;
var zod_1 = require("zod");
var shared_1 = require("./shared");
// Commissions are strictly entirely driven off Policy bindings. They cannot be created manually outside the Service automated hooks. 
// Standard schema maps updating the financial metadata cleanly.
exports.updateCommissionSchema = zod_1.z.object({
    status: zod_1.z.enum(['PENDING', 'PAID', 'CHARGEBACK', 'PARTIAL']).optional(),
    agent_commission_amount: zod_1.z.number().nonnegative().optional(),
    paid_commission: zod_1.z.number().nonnegative().optional(),
    carrier_statement_date: zod_1.z.string().optional()
});
exports.commissionListQuerySchema = shared_1.paginationQuerySchema.merge(shared_1.dateRangeQuerySchema).extend({
    status: zod_1.z.string().optional(),
    compStatus: zod_1.z.enum(['CALCULATED', 'NEEDS_REVIEW', 'OVERRIDDEN', 'ESTIMATED']).optional(),
    agentId: zod_1.z.string().uuid().optional(),
    policyId: zod_1.z.string().uuid().optional()
});
// Strips sensitive compensation elements purely server-side
function scrubCommissionForAgent(commission) {
    var agency_comp_percent = commission.agency_comp_percent, matched_agency_schedule_id = commission.matched_agency_schedule_id, matched_agent_schedule_id = commission.matched_agent_schedule_id, agency_gross_commission = commission.agency_gross_commission, agency_net_override_spread = commission.agency_net_override_spread, agentSafeFields = __rest(commission, ["agency_comp_percent", "matched_agency_schedule_id", "matched_agent_schedule_id", "agency_gross_commission", "agency_net_override_spread"]);
    return agentSafeFields;
}
