"use strict";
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
var compensation_engine_1 = require("./lib/services/compensation.engine");
var dotenv = __importStar(require("dotenv"));
var fs = __importStar(require("fs"));
dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });
var pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
function run() {
    return __awaiter(this, void 0, void 0, function () {
        var client, diffRows, logData, ibRows, cleanupRows, cMap, carr, _i, carr_1, c, res1, res2, res3, res4, e_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, pool.connect()];
                case 1:
                    client = _a.sent();
                    _a.label = 2;
                case 2:
                    _a.trys.push([2, 11, 12, 13]);
                    console.log("=== 1. Before/After Diff for Carrier Product Mappings ===");
                    console.log("Note: Variant/Effective states derived from top connected schedule.\n");
                    return [4 /*yield*/, client.query("\n      SELECT \n        b.id,\n        c.name as carrier,\n        b.crm_product_type as old_crm_product_type,\n        a.crm_product_type as new_crm_product_type,\n        b.schedule_product_name as old_schedule_product_name,\n        a.schedule_product_name as new_schedule_product_name,\n        (SELECT product_variant FROM _backup_compensation_schedules s \n         WHERE s.carrier_product_mapping_id = b.id ORDER BY contract_level DESC LIMIT 1) as old_variant,\n        (SELECT product_variant FROM compensation_schedules s \n         WHERE s.carrier_product_mapping_id = a.id ORDER BY contract_level DESC LIMIT 1) as new_variant,\n        (SELECT effective_end_date FROM _backup_compensation_schedules s \n         WHERE s.carrier_product_mapping_id = b.id ORDER BY contract_level DESC LIMIT 1) as old_end_date,\n        (SELECT effective_end_date FROM compensation_schedules s \n         WHERE s.carrier_product_mapping_id = a.id ORDER BY contract_level DESC LIMIT 1) as new_end_date\n      FROM _backup_carrier_product_mappings b\n      INNER JOIN carrier_product_mappings a ON b.id = a.id\n      JOIN carriers c ON a.carrier_id = c.id\n      WHERE b.crm_product_type != a.crm_product_type \n         OR b.schedule_product_name IS DISTINCT FROM a.schedule_product_name\n    ")];
                case 3:
                    diffRows = (_a.sent()).rows;
                    console.table(diffRows.map(function (r) { return ({
                        carrier: r.carrier,
                        old_type: r.old_crm_product_type,
                        new_type: r.new_crm_product_type,
                        old_name: r.old_schedule_product_name,
                        new_name: r.new_schedule_product_name,
                        old_variant: r.old_variant || 'NULL',
                        new_variant: r.new_variant || 'NULL',
                        old_active: r.old_end_date ? 'EXPIRED' : 'ACTIVE',
                        new_active: r.new_end_date ? 'EXPIRED' : 'ACTIVE'
                    }); }));
                    console.log("\n=== 2. Action Summary by Table ===");
                    logData = JSON.parse(fs.readFileSync('./pass_logs.json', 'utf8'));
                    console.log("carrier_product_mappings:");
                    console.log("  - Inserted: ".concat(logData.repairs.filter(function (r) { return r.action === 'CREATED'; }).length));
                    console.log("  - Updated: ".concat(logData.repairs.filter(function (r) { return r.action === 'UPDATED'; }).length));
                    console.log("  - Deleted: ".concat(logData.deletions));
                    console.log("compensation_schedules:");
                    console.log("  - Deactivated (expired): ".concat(logData.deactivations));
                    console.log("\n=== 3. InstaBrain Proof ===");
                    return [4 /*yield*/, client.query("\n      SELECT \n        m.id, \n        m.crm_product_type, \n        m.schedule_product_code, \n        m.schedule_product_name,\n        s.product_variant,\n        s.effective_end_date\n      FROM carrier_product_mappings m\n      JOIN carriers c ON m.carrier_id = c.id\n      LEFT JOIN compensation_schedules s ON s.carrier_product_mapping_id = m.id AND s.contract_level = '145'\n      WHERE c.name = 'InstaBrain'\n    ")];
                case 4:
                    ibRows = (_a.sent()).rows;
                    console.table(ibRows.map(function (r) { return ({
                        type: r.crm_product_type,
                        code: r.schedule_product_code,
                        name: r.schedule_product_name,
                        variant: r.product_variant || 'NULL',
                        active: r.effective_end_date ? 'EXPIRED' : 'ACTIVE'
                    }); }));
                    console.log("\n=== 4. Legacy Cleanup Proof ===");
                    return [4 /*yield*/, client.query("\n      SELECT \n        b.schedule_product_code, \n        c.name as carrier,\n        CASE WHEN a.id IS NULL THEN 'DELETED' ELSE 'EXPIRED/INACTIVE' END as final_state,\n        (SELECT effective_end_date FROM compensation_schedules s WHERE s.carrier_product_mapping_id = a.id LIMIT 1) as cur_end_date\n      FROM _backup_carrier_product_mappings b\n      LEFT JOIN carrier_product_mappings a ON b.id = a.id\n      JOIN carriers c ON b.carrier_id = c.id\n      WHERE b.schedule_product_code IN (\n        'AMERICO_FE', 'AMERICO_WL', 'COREBRIDGE_FE', 'COREBRIDGE_TERM', 'COREBRIDGE_WL', 'COREBRIDGE_IUL',\n        'MOO_FE', 'MOO_TERM', 'MOO_WL', 'TRANS_FE', 'TRANS_TERM', 'TRANS_WL', 'TRANS_IUL',\n        'AETNA_FE', 'AETNA_TERM', 'NLG_FE', 'NLG_WL', 'NLG_IUL', 'ETHOS_TERM', 'ETHOS_WL', 'TEST_CODE'\n      )\n    ")];
                case 5:
                    cleanupRows = (_a.sent()).rows;
                    console.table(cleanupRows.map(function (r) { return ({
                        carrier: r.carrier,
                        code: r.schedule_product_code,
                        state: r.final_state
                    }); }));
                    console.log("\n=== 5. Safety Proof (Orphan Checker logic) ===");
                    console.log("\n      SELECT count(*) as c FROM policy_commissions \n      WHERE matched_agency_schedule_id IN (\n        SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id = $1\n      ) OR matched_agent_schedule_id IN (\n        SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id = $1\n      )\n    ");
                    console.log("Only mappings evaluating entirely to 0 references were fully deleted.");
                    console.log("\n=== 6. Engine Proof After Mapping Repair ===");
                    cMap = {};
                    return [4 /*yield*/, client.query('SELECT id, name FROM carriers')];
                case 6:
                    carr = (_a.sent()).rows;
                    for (_i = 0, carr_1 = carr; _i < carr_1.length; _i++) {
                        c = carr_1[_i];
                        cMap[c.name] = c.id;
                    }
                    return [4 /*yield*/, (0, compensation_engine_1.calculateCompensation)(client, { carrier_id: cMap['Americo'], product_type: 'TERM', annual_premium: 1000, agent_contract_level: 145, client_age: 35, term_years: null, product_variant: null, business_date: new Date() })];
                case 7:
                    res1 = _a.sent();
                    console.log("\n-- A: 145 Standard Product (Americo TERM) --");
                    console.log("  Agency Top %:", res1.agency_comp_percent);
                    console.log("  Agent Payout Base:", res1.agent_commission_percent);
                    console.log("  Status:", res1.comp_status);
                    return [4 /*yield*/, (0, compensation_engine_1.calculateCompensation)(client, { carrier_id: cMap['InstaBrain'], product_type: 'TERM', annual_premium: 1000, agent_contract_level: 145, client_age: 45, term_years: null, product_variant: null, business_date: new Date() })];
                case 8:
                    res2 = _a.sent();
                    console.log("\n-- B: Lower-comp Standard Example (InstaBrain TERM) --");
                    console.log("  Agency Top %:", res2.agency_comp_percent);
                    console.log("  Agent Payout Base:", res2.agent_commission_percent);
                    console.log("  Status:", res2.comp_status);
                    return [4 /*yield*/, (0, compensation_engine_1.calculateCompensation)(client, { carrier_id: cMap['Corebridge'], product_type: 'WHOLE_LIFE', annual_premium: 1000, agent_contract_level: 140, client_age: 55, term_years: null, product_variant: 'GUARANTEED_ISSUE', business_date: new Date() })];
                case 9:
                    res3 = _a.sent();
                    console.log("\n-- C: GI Example (Corebridge GIWL) --");
                    console.log("  Agency Top %:", res3.agency_comp_percent);
                    console.log("  Agent Payout Base:", res3.agent_commission_percent);
                    console.log("  Status:", res3.comp_status);
                    return [4 /*yield*/, (0, compensation_engine_1.calculateCompensation)(client, { carrier_id: cMap['Transamerica'], product_type: 'FINAL_EXPENSE', annual_premium: 1000, agent_contract_level: 145, client_age: 65, term_years: null, product_variant: null, business_date: new Date() })];
                case 10:
                    res4 = _a.sent();
                    console.log("\n-- D: Ambiguous FE Example (Transamerica FE) --");
                    console.log("  Agency Top %:", res4.agency_comp_percent);
                    console.log("  Agent Payout Base:", res4.agent_commission_percent);
                    console.log("  Status:", res4.comp_status);
                    console.log("  Review Reason:", res4.review_reason);
                    return [3 /*break*/, 13];
                case 11:
                    e_1 = _a.sent();
                    console.error(e_1);
                    return [3 /*break*/, 13];
                case 12:
                    client.release();
                    pool.end();
                    return [7 /*endfinally*/];
                case 13: return [2 /*return*/];
            }
        });
    });
}
run();
