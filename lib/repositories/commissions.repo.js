"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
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
exports.COMMISSION_PUBLIC_PROJECTION = exports.COMMISSION_INTERNAL_PROJECTION = void 0;
exports.insertHydratedCommission = insertHydratedCommission;
exports.updateCommissionCompensation = updateCommissionCompensation;
exports.getCommissionByPolicyId = getCommissionByPolicyId;
exports.updateCommission = updateCommission;
exports.getCommissionById = getCommissionById;
exports.fetchCommissionsList = fetchCommissionsList;
exports.COMMISSION_INTERNAL_PROJECTION = "\n    id, policy_id, agent_id, estimated_annual_premium, estimated_commission,\n    paid_commission, commission_status, carrier_statement_date, created_at,\n    updated_at, agency_comp_percent, matched_agency_schedule_id, matched_agent_schedule_id, agency_gross_commission,\n    agent_commission_percent, agent_advance_months, agent_commission_amount,\n    agency_net_override_spread, calculated_at, calculation_version, comp_status\n";
exports.COMMISSION_PUBLIC_PROJECTION = "\n    id, policy_id, agent_id, estimated_annual_premium, estimated_commission,\n    paid_commission, commission_status, carrier_statement_date, created_at,\n    updated_at, comp_status, agent_commission_amount, agent_commission_percent,\n    agent_advance_months\n";
// ═══════════════════════════════════════════════════════
// INSERT — Fully hydrated commission from engine output
// ═══════════════════════════════════════════════════════
function insertHydratedCommission(client, data) {
    return __awaiter(this, void 0, void 0, function () {
        var rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, client.query("INSERT INTO policy_commissions \n         (policy_id, agent_id, estimated_annual_premium, commission_status, comp_status,\n          matched_agency_schedule_id, matched_agent_schedule_id, agency_comp_percent, agency_gross_commission,\n          agent_commission_percent, agent_advance_months, agent_commission_amount,\n          agency_net_override_spread, calculated_at, calculation_version)\n         VALUES ($1, $2, $3, 'PENDING', $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), 1)\n         RETURNING ".concat(exports.COMMISSION_INTERNAL_PROJECTION, ";"), [
                        data.policy_id,
                        data.agent_id,
                        data.estimated_annual_premium,
                        data.comp_status,
                        data.matched_agency_schedule_id,
                        data.matched_agent_schedule_id,
                        data.agency_comp_percent,
                        data.agency_gross_commission,
                        data.agent_commission_percent,
                        data.agent_advance_months,
                        data.agent_commission_amount,
                        data.agency_net_override_spread,
                    ])];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows[0]];
            }
        });
    });
}
// ═══════════════════════════════════════════════════════
// UPDATE — Recalculation path (premium/carrier/product change)
// ═══════════════════════════════════════════════════════
function updateCommissionCompensation(client, id, data) {
    return __awaiter(this, void 0, void 0, function () {
        var rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, client.query("UPDATE policy_commissions SET\n            estimated_annual_premium = $2,\n            comp_status = $3,\n            matched_agency_schedule_id = $4,\n            matched_agent_schedule_id = $5,\n            agency_comp_percent = $6,\n            agency_gross_commission = $7,\n            agent_commission_percent = $8,\n            agent_advance_months = $9,\n            agent_commission_amount = $10,\n            agency_net_override_spread = $11,\n            calculated_at = NOW(),\n            calculation_version = COALESCE(calculation_version, 0) + 1,\n            updated_at = NOW()\n         WHERE id = $1\n         RETURNING ".concat(exports.COMMISSION_INTERNAL_PROJECTION, ";"), [
                        id,
                        data.estimated_annual_premium,
                        data.comp_status,
                        data.matched_agency_schedule_id,
                        data.matched_agent_schedule_id,
                        data.agency_comp_percent,
                        data.agency_gross_commission,
                        data.agent_commission_percent,
                        data.agent_advance_months,
                        data.agent_commission_amount,
                        data.agency_net_override_spread,
                    ])];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows[0]];
            }
        });
    });
}
// ═══════════════════════════════════════════════════════
// GET BY POLICY — for recalculation lookups
// ═══════════════════════════════════════════════════════
function getCommissionByPolicyId(client, policyId) {
    return __awaiter(this, void 0, void 0, function () {
        var rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, client.query("SELECT ".concat(exports.COMMISSION_INTERNAL_PROJECTION, " FROM policy_commissions WHERE policy_id = $1 LIMIT 1"), [policyId])];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows[0] || null];
            }
        });
    });
}
// ═══════════════════════════════════════════════════════
// EXISTING OPERATIONS — preserved
// ═══════════════════════════════════════════════════════
function updateCommission(client, id, data) {
    return __awaiter(this, void 0, void 0, function () {
        var updates, values, idx, rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    updates = [];
                    values = [id];
                    idx = 2;
                    if (data.status) {
                        updates.push("commission_status = $".concat(idx++));
                        values.push(data.status);
                    }
                    if (data.agent_commission_amount !== undefined) {
                        updates.push("agent_commission_amount = $".concat(idx++));
                        values.push(data.agent_commission_amount);
                    }
                    if (data.paid_commission !== undefined) {
                        updates.push("paid_commission = $".concat(idx++));
                        values.push(data.paid_commission);
                    }
                    if (data.carrier_statement_date !== undefined) {
                        updates.push("carrier_statement_date = $".concat(idx++));
                        values.push(data.carrier_statement_date);
                    }
                    updates.push("updated_at = NOW()");
                    if (updates.length === 1)
                        throw new Error("No fields provided for Commission update.");
                    return [4 /*yield*/, client.query("UPDATE policy_commissions SET ".concat(updates.join(', '), " WHERE id = $1 RETURNING ").concat(exports.COMMISSION_INTERNAL_PROJECTION, ";"), values)];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows[0]];
            }
        });
    });
}
function getCommissionById(client, id) {
    return __awaiter(this, void 0, void 0, function () {
        var rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, client.query("SELECT ".concat(exports.COMMISSION_INTERNAL_PROJECTION, " FROM policy_commissions WHERE id = $1"), [id])];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows[0] || null];
            }
        });
    });
}
function fetchCommissionsList(client, filters) {
    return __awaiter(this, void 0, void 0, function () {
        var offset, queryClause, values, idx, rows, total, items;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    offset = (filters.page - 1) * filters.pageSize;
                    queryClause = "WHERE 1=1 ";
                    values = [];
                    idx = 1;
                    if (filters.status) {
                        queryClause += "AND commission_status = $".concat(idx++, " ");
                        values.push(filters.status);
                    }
                    if (filters.compStatus) {
                        queryClause += "AND comp_status = $".concat(idx++, " ");
                        values.push(filters.compStatus);
                    }
                    if (filters.agentId) {
                        queryClause += "AND agent_id = $".concat(idx++, " ");
                        values.push(filters.agentId);
                    }
                    if (filters.policyId) {
                        queryClause += "AND policy_id = $".concat(idx++, " ");
                        values.push(filters.policyId);
                    }
                    values.push(filters.pageSize, offset);
                    return [4 /*yield*/, client.query("SELECT ".concat(exports.COMMISSION_INTERNAL_PROJECTION, ", COUNT(*) OVER() AS __total_count FROM policy_commissions ").concat(queryClause, " ORDER BY created_at ").concat(filters.sortDir === 'asc' ? 'ASC' : 'DESC', " LIMIT $").concat(idx, " OFFSET $").concat(idx + 1), values)];
                case 1:
                    rows = (_a.sent()).rows;
                    total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
                    items = rows.map(function (r) {
                        var __total_count = r.__total_count, commission = __rest(r, ["__total_count"]);
                        return commission;
                    });
                    return [2 /*return*/, { items: items, total: total }];
            }
        });
    });
}
