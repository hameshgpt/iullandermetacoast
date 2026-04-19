"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
var pg_1 = require("pg");
var compensation_engine_1 = require("../lib/services/compensation.engine");
var commissions_repo_1 = require("../lib/repositories/commissions.repo");
var dotenv = __importStar(require("dotenv"));
var fs = __importStar(require("fs"));
dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });
var pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
function runRecalcAudit() {
    return __awaiter(this, void 0, void 0, function () {
        var client, policies, agentLevels, agentLevelMap, _i, agentLevels_1, al, scanned, safeToRecalculate, indeterminate, needsManualReview, _a, policies_1, row, agentLevel, calcParams, result, e_1, matches, _b, safeToRecalculate_1, safe;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0: return [4 /*yield*/, pool.connect()];
                case 1:
                    client = _c.sent();
                    _c.label = 2;
                case 2:
                    _c.trys.push([2, , 15, 16]);
                    return [4 /*yield*/, client.query("\n      SELECT \n        pc.id as commission_id,\n        pc.policy_id,\n        p.application_id,\n        a.carrier_id,\n        a.product_type,\n        p.annual_premium as premium,\n        a.agent_id,\n        EXTRACT(YEAR FROM age(CURRENT_DATE, COALESCE(c.date_of_birth::date, CURRENT_DATE - INTERVAL '35 years'))) as client_age,\n        a.status as app_status,\n        pc.agent_commission_percent as old_percent,\n        pc.comp_status as old_status,\n        pc.agent_commission_amount as old_amount,\n        pc.calculation_version\n      FROM policy_commissions pc\n      JOIN policies p ON pc.policy_id = p.id\n      JOIN applications a ON p.application_id = a.id\n      JOIN clients c ON a.client_id = c.id\n      WHERE COALESCE(pc.calculation_version, 1) < 2\n    ")];
                case 3:
                    policies = (_c.sent()).rows;
                    return [4 /*yield*/, client.query("\n      SELECT id as user_id, COALESCE(contract_level, 100) as contract_level FROM users\n    ")];
                case 4:
                    agentLevels = (_c.sent()).rows;
                    agentLevelMap = {};
                    for (_i = 0, agentLevels_1 = agentLevels; _i < agentLevels_1.length; _i++) {
                        al = agentLevels_1[_i];
                        agentLevelMap[al.user_id] = parseInt(al.contract_level, 10);
                    }
                    scanned = 0;
                    safeToRecalculate = [];
                    indeterminate = [];
                    needsManualReview = [];
                    _a = 0, policies_1 = policies;
                    _c.label = 5;
                case 5:
                    if (!(_a < policies_1.length)) return [3 /*break*/, 10];
                    row = policies_1[_a];
                    scanned++;
                    agentLevel = agentLevelMap[row.agent_id];
                    if (!agentLevel) {
                        indeterminate.push({ id: row.commission_id, reason: 'Missing active agent contract' });
                        return [3 /*break*/, 9];
                    }
                    calcParams = {
                        carrier_id: row.carrier_id,
                        product_type: row.product_type,
                        annual_premium: parseFloat(row.premium),
                        agent_contract_level: agentLevel,
                        client_age: row.client_age,
                        term_years: null,
                        product_variant: null,
                        business_date: new Date()
                    };
                    _c.label = 6;
                case 6:
                    _c.trys.push([6, 8, , 9]);
                    return [4 /*yield*/, (0, compensation_engine_1.calculateCompensation)(client, calcParams)];
                case 7:
                    result = _c.sent();
                    if (result.comp_status === 'NEEDS_REVIEW') {
                        needsManualReview.push({
                            id: row.commission_id,
                            reason: result.review_reason || 'Engine returned NEEDS_REVIEW',
                            old_amount: row.old_amount
                        });
                    }
                    else {
                        safeToRecalculate.push({
                            id: row.commission_id,
                            policy_id: row.policy_id,
                            calcParams: calcParams,
                            result: result,
                            old: { amount: parseFloat(row.old_amount), status: row.old_status },
                            is_match: parseFloat(result.agent_commission_amount.toFixed(2)) === parseFloat(parseFloat(row.old_amount).toFixed(2))
                        });
                    }
                    return [3 /*break*/, 9];
                case 8:
                    e_1 = _c.sent();
                    indeterminate.push({ id: row.commission_id, reason: 'Engine threw error: ' + e_1.message });
                    return [3 /*break*/, 9];
                case 9:
                    _a++;
                    return [3 /*break*/, 5];
                case 10:
                    matches = 0;
                    _b = 0, safeToRecalculate_1 = safeToRecalculate;
                    _c.label = 11;
                case 11:
                    if (!(_b < safeToRecalculate_1.length)) return [3 /*break*/, 14];
                    safe = safeToRecalculate_1[_b];
                    if (safe.is_match) {
                        matches++;
                    }
                    return [4 /*yield*/, (0, commissions_repo_1.updateCommissionCompensation)(client, safe.id, __assign({ estimated_annual_premium: safe.calcParams.annual_premium }, safe.result))];
                case 12:
                    _c.sent();
                    _c.label = 13;
                case 13:
                    _b++;
                    return [3 /*break*/, 11];
                case 14:
                    fs.writeFileSync('recalc_candidates.json', JSON.stringify({
                        scanned: scanned,
                        safeToRecalculate: safeToRecalculate,
                        matches: matches,
                        indeterminate: indeterminate,
                        needsManualReview: needsManualReview
                    }, null, 2));
                    console.log("Scanned: ".concat(scanned));
                    console.log("Safe: ".concat(safeToRecalculate.length, " (Recalculated & persisted)"));
                    console.log("Match: ".concat(matches));
                    console.log("Indeterminate: ".concat(indeterminate.length));
                    console.log("Manual Review: ".concat(needsManualReview.length));
                    return [3 /*break*/, 16];
                case 15:
                    client.release();
                    pool.end();
                    return [7 /*endfinally*/];
                case 16: return [2 /*return*/];
            }
        });
    });
}
runRecalcAudit();
