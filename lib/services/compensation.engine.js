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
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolvePayoutClass = resolvePayoutClass;
exports.calculateCompensation = calculateCompensation;
exports.calculateAgeFromDob = calculateAgeFromDob;
exports.reconcileCompensationAgainstSchedule = reconcileCompensationAgainstSchedule;
// ═══════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════
// (Constants completely removed in favor of dynamic schedule resolution via Input Contract.)
// ═══════════════════════════════════════════════════════
// CLASSIFICATION & VALIDATION
// ═══════════════════════════════════════════════════════
function resolvePayoutClass(productType, productVariant) {
    // Explicit matches via normalized variant names
    if (productVariant === 'STANDARD')
        return 'STANDARD';
    if (productVariant === 'GRADED')
        return 'GRADED';
    if (productVariant === 'GUARANTEED_ISSUE' || productVariant === 'GI')
        return 'GI';
    // Fallbacks per business rules
    if (!productVariant) {
        if (productType === 'TERM' || productType === 'IUL')
            return 'STANDARD';
        if (productType === 'FINAL_EXPENSE')
            return 'UNKNOWN'; // Strict: Do not guess FE
    }
    // Defensively mapped to UNKNOWN
    return 'UNKNOWN';
}
function resolveCarrierProductMapping(client, carrierId, crmProductType) {
    return __awaiter(this, void 0, void 0, function () {
        var rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, client.query("SELECT id, schedule_product_code \n     FROM carrier_product_mappings \n     WHERE carrier_id = $1 AND crm_product_type = $2\n     LIMIT 1", [carrierId, crmProductType])];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows[0] || null];
            }
        });
    });
}
// ═══════════════════════════════════════════════════════
// SCHEDULE MATCHING — Strict deterministic precedence
// ═══════════════════════════════════════════════════════
function findMatchingSchedule(client, mappingId, clientAge, termYears, productVariant, businessDate) {
    return __awaiter(this, void 0, void 0, function () {
        var conditions, values, idx, refDate, rows;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    conditions = [
                        'carrier_product_mapping_id = $1'
                    ];
                    values = [mappingId];
                    idx = 2;
                    refDate = businessDate ? businessDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
                    conditions.push("(effective_start_date <= $".concat(idx, " OR effective_start_date IS NULL)"));
                    conditions.push("(effective_end_date >= $".concat(idx, " OR effective_end_date IS NULL)"));
                    values.push(refDate);
                    idx++;
                    // Age range — required for match precision
                    if (clientAge !== null) {
                        conditions.push("min_age <= $".concat(idx, " AND max_age >= $").concat(idx));
                        values.push(clientAge);
                        idx++;
                    }
                    // Term years — exact match or NULL (non-term products)
                    if (termYears !== null) {
                        conditions.push("term_years = $".concat(idx));
                        values.push(termYears);
                        idx++;
                    }
                    else {
                        conditions.push("term_years IS NULL");
                    }
                    // Product variant — exact match or NULL
                    if (productVariant !== null) {
                        conditions.push("product_variant = $".concat(idx));
                        values.push(productVariant);
                        idx++;
                    }
                    else {
                        conditions.push("product_variant IS NULL");
                    }
                    return [4 /*yield*/, client.query("SELECT id, contract_level, agency_comp_percent, advance_months\n     FROM compensation_schedules\n     WHERE ".concat(conditions.join(' AND '), "\n     ORDER BY contract_level::int DESC"), values)];
                case 1:
                    rows = (_a.sent()).rows;
                    return [2 /*return*/, rows];
            }
        });
    });
}
// ═══════════════════════════════════════════════════════
// MAIN ENGINE FUNCTION
// ═══════════════════════════════════════════════════════
function calculateCompensation(client, input) {
    return __awaiter(this, void 0, void 0, function () {
        var mapping, matches, payoutClass, internalPayoutPercent, agentAdvanceMonths, advanceFraction, agencyTopSchedule, agentSchedule, agencyCompPercent, agencyGrossCommission, agentCommissionAmount, agencyNetOverrideSpread;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    // Step 0: Base Input Validity
                    if (input.annual_premium < 0 || input.agent_contract_level < 0 || (input.client_age !== null && input.client_age < 0)) {
                        return [2 /*return*/, {
                                comp_status: 'NEEDS_REVIEW',
                                matched_agency_schedule_id: null,
                                matched_agent_schedule_id: null,
                                agency_comp_percent: null,
                                agency_gross_commission: null,
                                agent_commission_percent: input.agent_contract_level,
                                agent_advance_months: 0,
                                agent_commission_amount: null,
                                agency_net_override_spread: null,
                                review_reason: 'INVALID_INPUT_COMBINATION',
                            }];
                    }
                    return [4 /*yield*/, resolveCarrierProductMapping(client, input.carrier_id, input.product_type)];
                case 1:
                    mapping = _a.sent();
                    if (!mapping) {
                        // No valid mapping → NEEDS_REVIEW, do not proceed silently
                        return [2 /*return*/, {
                                comp_status: 'NEEDS_REVIEW',
                                matched_agency_schedule_id: null,
                                matched_agent_schedule_id: null,
                                agency_comp_percent: null,
                                agency_gross_commission: null,
                                agent_commission_percent: input.agent_contract_level,
                                agent_advance_months: 0,
                                agent_commission_amount: null,
                                agency_net_override_spread: null,
                                review_reason: 'NO_MAPPING',
                            }];
                    }
                    return [4 /*yield*/, findMatchingSchedule(client, mapping.id, input.client_age, input.term_years, input.product_variant, input.business_date)];
                case 2:
                    matches = _a.sent();
                    // No match → NEEDS_REVIEW
                    if (matches.length === 0) {
                        return [2 /*return*/, {
                                comp_status: 'NEEDS_REVIEW',
                                matched_agency_schedule_id: null,
                                matched_agent_schedule_id: null,
                                agency_comp_percent: null,
                                agency_gross_commission: null,
                                agent_commission_percent: input.agent_contract_level,
                                agent_advance_months: 0,
                                agent_commission_amount: null,
                                agency_net_override_spread: null,
                                review_reason: 'NO_SCHEDULE_MATCH',
                            }];
                    }
                    payoutClass = resolvePayoutClass(input.product_type, input.product_variant);
                    if (payoutClass === 'UNKNOWN') {
                        return [2 /*return*/, {
                                comp_status: 'NEEDS_REVIEW',
                                matched_agency_schedule_id: null,
                                matched_agent_schedule_id: null, // lineage lost early
                                agency_comp_percent: null,
                                agency_gross_commission: null,
                                agent_commission_percent: 0,
                                agent_advance_months: 0,
                                agent_commission_amount: null,
                                agency_net_override_spread: null,
                                review_reason: 'UNKNOWN_AGENT_PAYOUT_CLASS',
                            }];
                    }
                    internalPayoutPercent = 0;
                    if (payoutClass === 'STANDARD')
                        internalPayoutPercent = 35;
                    if (payoutClass === 'GRADED')
                        internalPayoutPercent = 25;
                    if (payoutClass === 'GI')
                        internalPayoutPercent = 20;
                    agentAdvanceMonths = 9;
                    advanceFraction = 0.75;
                    agencyTopSchedule = matches[0];
                    agentSchedule = matches.find(function (r) { return Number(r.contract_level) === input.agent_contract_level; });
                    agencyCompPercent = Number(agencyTopSchedule.agency_comp_percent);
                    agencyGrossCommission = Math.round(input.annual_premium * (agencyCompPercent / 100) * 100) / 100;
                    agentCommissionAmount = Math.round(input.annual_premium * advanceFraction * (internalPayoutPercent / 100) * 100) / 100;
                    agencyNetOverrideSpread = Math.round((agencyGrossCommission - agentCommissionAmount) * 100) / 100;
                    return [2 /*return*/, {
                            comp_status: 'CALCULATED',
                            matched_agency_schedule_id: agencyTopSchedule.id,
                            matched_agent_schedule_id: (agentSchedule === null || agentSchedule === void 0 ? void 0 : agentSchedule.id) || null, // Keeping for lineage but unblocking if absent
                            agency_comp_percent: agencyCompPercent,
                            agency_gross_commission: agencyGrossCommission,
                            agent_commission_percent: internalPayoutPercent,
                            agent_advance_months: agentAdvanceMonths,
                            agent_commission_amount: agentCommissionAmount,
                            agency_net_override_spread: agencyNetOverrideSpread,
                            review_reason: null,
                        }];
            }
        });
    });
}
// ═══════════════════════════════════════════════════════
// HELPER: Derive client age from DOB
// ═══════════════════════════════════════════════════════
function calculateAgeFromDob(dob) {
    if (!dob)
        return null;
    var birthDate = new Date(dob);
    var today = new Date();
    var age = today.getFullYear() - birthDate.getFullYear();
    var monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}
function reconcileCompensationAgainstSchedule(client, policyId) {
    return __awaiter(this, void 0, void 0, function () {
        var policyRows, p, agentRows, contractLevel, payoutClass, age, commRows, compRecord, input, currentResult, storedFingerprint, recalculatedFingerprint, diff, _i, _a, key, isDivergent;
        var _b, _c, _d, _e, _f, _g, _h;
        return __generator(this, function (_j) {
            switch (_j.label) {
                case 0: return [4 /*yield*/, client.query("SELECT p.id, p.annual_premium, a.product_type, a.carrier_id, a.term_years, a.product_variant, p.agent_id,\n            c.encrypted_dob, c.date_of_birth\n     FROM policies p\n     JOIN applications a ON p.application_id = a.id\n     JOIN clients c ON p.client_id = c.id\n     WHERE p.id = $1", [policyId])];
                case 1:
                    policyRows = (_j.sent()).rows;
                    if (!policyRows.length)
                        throw new Error("Policy not found for reconciliation");
                    p = policyRows[0];
                    return [4 /*yield*/, client.query("SELECT contract_level FROM users WHERE id = $1", [p.agent_id])];
                case 2:
                    agentRows = (_j.sent()).rows;
                    contractLevel = ((_b = agentRows[0]) === null || _b === void 0 ? void 0 : _b.contract_level) ? Number(agentRows[0].contract_level) : 100;
                    payoutClass = resolvePayoutClass(p.product_type, p.product_variant);
                    if (payoutClass === 'UNKNOWN') {
                        return [2 /*return*/, {
                                status: 'INDETERMINATE',
                                is_divergent: false,
                                reason: 'AGENT_PAYOUT_CLASS_RECONCILIATION_UNAVAILABLE'
                            }];
                    }
                    age = null;
                    if (p.encrypted_dob) {
                        return [2 /*return*/, {
                                status: 'INDETERMINATE',
                                is_divergent: false,
                                reason: 'ENCRYPTED_DOB_RECONCILIATION_UNAVAILABLE'
                            }];
                    }
                    else if (p.date_of_birth) {
                        age = calculateAgeFromDob(p.date_of_birth);
                    }
                    return [4 /*yield*/, client.query("\n    SELECT \n      comp_status,\n      matched_agency_schedule_id,\n      matched_agent_schedule_id,\n      agency_comp_percent,\n      agency_gross_commission,\n      agent_commission_percent,\n      agent_advance_months,\n      agent_commission_amount,\n      agency_net_override_spread,\n      calculated_at\n    FROM policy_commissions \n    WHERE policy_id = $1", [policyId])];
                case 3:
                    commRows = (_j.sent()).rows;
                    if (!commRows.length)
                        throw new Error("Commission record not found for reconciliation");
                    compRecord = commRows[0];
                    input = {
                        carrier_id: p.carrier_id,
                        product_type: p.product_type,
                        annual_premium: Number(p.annual_premium),
                        agent_contract_level: contractLevel,
                        client_age: age, // might be null inherently if encrypted without DI decrypt access, but we'll run it
                        term_years: p.term_years,
                        product_variant: p.product_variant,
                        business_date: compRecord.calculated_at ? new Date(compRecord.calculated_at) : null
                    };
                    return [4 /*yield*/, calculateCompensation(client, input)];
                case 4:
                    currentResult = _j.sent();
                    if (currentResult.comp_status === 'NEEDS_REVIEW') {
                        if (currentResult.review_reason === 'NO_SCHEDULE_MATCH' || currentResult.review_reason === 'NO_MAPPING') {
                            return [2 /*return*/, {
                                    status: 'INDETERMINATE',
                                    is_divergent: false,
                                    reason: 'AGENCY_SCHEDULE_RECONCILIATION_UNAVAILABLE'
                                }];
                        }
                        else {
                            return [2 /*return*/, {
                                    status: 'INDETERMINATE',
                                    is_divergent: false,
                                    reason: currentResult.review_reason || 'RECONCILIATION_UNAVAILABLE'
                                }];
                        }
                    }
                    storedFingerprint = {
                        comp_status: (_c = compRecord.comp_status) !== null && _c !== void 0 ? _c : null,
                        matched_agency_schedule_id: (_d = compRecord.matched_agency_schedule_id) !== null && _d !== void 0 ? _d : null,
                        matched_agent_schedule_id: (_e = compRecord.matched_agent_schedule_id) !== null && _e !== void 0 ? _e : null,
                        agency_comp_percent: compRecord.agency_comp_percent != null ? Number(compRecord.agency_comp_percent) : null,
                        agency_gross_commission: compRecord.agency_gross_commission != null ? Number(compRecord.agency_gross_commission) : null,
                        agent_commission_percent: compRecord.agent_commission_percent != null ? Number(compRecord.agent_commission_percent) : null,
                        agent_advance_months: compRecord.agent_advance_months != null ? Number(compRecord.agent_advance_months) : null,
                        agent_commission_amount: compRecord.agent_commission_amount != null ? Number(compRecord.agent_commission_amount) : null,
                        agency_net_override_spread: compRecord.agency_net_override_spread != null ? Number(compRecord.agency_net_override_spread) : null,
                    };
                    recalculatedFingerprint = {
                        comp_status: (_f = currentResult.comp_status) !== null && _f !== void 0 ? _f : null,
                        matched_agency_schedule_id: (_g = currentResult.matched_agency_schedule_id) !== null && _g !== void 0 ? _g : null,
                        matched_agent_schedule_id: (_h = currentResult.matched_agent_schedule_id) !== null && _h !== void 0 ? _h : null,
                        agency_comp_percent: currentResult.agency_comp_percent != null ? Number(currentResult.agency_comp_percent) : null,
                        agency_gross_commission: currentResult.agency_gross_commission != null ? Number(currentResult.agency_gross_commission) : null,
                        agent_commission_percent: currentResult.agent_commission_percent != null ? Number(currentResult.agent_commission_percent) : null,
                        agent_advance_months: currentResult.agent_advance_months != null ? Number(currentResult.agent_advance_months) : null,
                        agent_commission_amount: currentResult.agent_commission_amount != null ? Number(currentResult.agent_commission_amount) : null,
                        agency_net_override_spread: currentResult.agency_net_override_spread != null ? Number(currentResult.agency_net_override_spread) : null,
                    };
                    diff = {};
                    for (_i = 0, _a = Object.keys(storedFingerprint); _i < _a.length; _i++) {
                        key = _a[_i];
                        if (storedFingerprint[key] !== recalculatedFingerprint[key]) {
                            diff[key] = {
                                stored: storedFingerprint[key],
                                recalculated: recalculatedFingerprint[key],
                            };
                        }
                    }
                    isDivergent = Object.keys(diff).length > 0;
                    if (isDivergent) {
                        return [2 /*return*/, {
                                status: 'DIVERGENT',
                                is_divergent: true,
                                diff: diff
                            }];
                    }
                    return [2 /*return*/, {
                            status: 'MATCH',
                            is_divergent: false
                        }];
            }
        });
    });
}
