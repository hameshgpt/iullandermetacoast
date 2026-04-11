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
var dotenv = __importStar(require("dotenv"));
var fs = __importStar(require("fs"));
dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });
var pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
var EXACT_SYNTHETIC_EMAILS = [
    'test@example.com',
    'demo@example.com',
    'fake@example.com',
    'cypress@test.com',
    'admin@test.com',
    'agent@test.com',
    'manager@test.com'
];
function runPurge() {
    return __awaiter(this, void 0, void 0, function () {
        var client, report, testUsers, testClients, userIds, clientIds, appIds, apps, policyIds, policies, testCarriers, carrierIds, deleteSafe, leads, leadIds, e_1, mappings, mappingIds, e_2, e_3;
        var _this = this;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, pool.connect()];
                case 1:
                    client = _a.sent();
                    report = {
                        candidates: [],
                        deletedByTable: {},
                        skippedByTable: {},
                        failures: [],
                        transactionStatus: 'PENDING'
                    };
                    _a.label = 2;
                case 2:
                    _a.trys.push([2, 51, 54, 55]);
                    // PRE-FETCH CANDIDATES (DETERMINISTIC GATHERING)
                    console.log('Gathering purge candidates...');
                    return [4 /*yield*/, client.query("\n      SELECT id, email FROM users \n      WHERE email = ANY($1)\n    ", [EXACT_SYNTHETIC_EMAILS])];
                case 3:
                    testUsers = (_a.sent()).rows;
                    return [4 /*yield*/, client.query("\n      SELECT id, email FROM clients \n      WHERE email = ANY($1)\n    ", [EXACT_SYNTHETIC_EMAILS])];
                case 4:
                    testClients = (_a.sent()).rows;
                    userIds = testUsers.map(function (u) { return u.id; });
                    clientIds = testClients.map(function (c) { return c.id; });
                    testUsers.forEach(function (u) { return report.candidates.push({ table: 'users', id: u.id, reason: "Synthetic Email: ".concat(u.email), status: 'SAFE_TO_DELETE' }); });
                    testClients.forEach(function (c) { return report.candidates.push({ table: 'clients', id: c.id, reason: "Synthetic Email: ".concat(c.email), status: 'SAFE_TO_DELETE' }); });
                    appIds = [];
                    if (!(userIds.length > 0 || clientIds.length > 0)) return [3 /*break*/, 6];
                    return [4 /*yield*/, client.query("\n         SELECT id FROM applications WHERE client_id = ANY($1) OR agent_id = ANY($2)\n       ", [clientIds, userIds])];
                case 5:
                    apps = (_a.sent()).rows;
                    appIds = apps.map(function (r) { return r.id; });
                    appIds.forEach(function (id) { return report.candidates.push({ table: 'applications', id: id, reason: "Orphaned tied to synthetic user/client", status: 'SAFE_TO_DELETE' }); });
                    _a.label = 6;
                case 6:
                    policyIds = [];
                    if (!(appIds.length > 0)) return [3 /*break*/, 8];
                    return [4 /*yield*/, client.query("SELECT id FROM policies WHERE application_id = ANY($1)", [appIds])];
                case 7:
                    policies = (_a.sent()).rows;
                    policyIds = policies.map(function (r) { return r.id; });
                    policyIds.forEach(function (id) { return report.candidates.push({ table: 'policies', id: id, reason: "Tied to synthetic application", status: 'SAFE_TO_DELETE' }); });
                    _a.label = 8;
                case 8: return [4 /*yield*/, client.query("\n      SELECT id, name FROM carriers WHERE name IN ('Test Carrier', 'Demo Carrier', 'Fake Carrier')\n    ")];
                case 9:
                    testCarriers = (_a.sent()).rows;
                    carrierIds = testCarriers.map(function (c) { return c.id; });
                    testCarriers.forEach(function (c) { return report.candidates.push({ table: 'carriers', id: c.id, reason: "Synthetic Carrier: ".concat(c.name), status: 'SAFE_TO_DELETE' }); });
                    // START TRANSACTION
                    console.log('Beginning production-safe transaction block...');
                    return [4 /*yield*/, client.query('BEGIN')];
                case 10:
                    _a.sent();
                    deleteSafe = function (tableName, col, ids) { return __awaiter(_this, void 0, void 0, function () {
                        var res, e_4;
                        return __generator(this, function (_a) {
                            switch (_a.label) {
                                case 0:
                                    if (ids.length === 0)
                                        return [2 /*return*/];
                                    _a.label = 1;
                                case 1:
                                    _a.trys.push([1, 3, , 4]);
                                    return [4 /*yield*/, client.query("DELETE FROM ".concat(tableName, " WHERE ").concat(col, " = ANY($1) RETURNING id"), [ids])];
                                case 2:
                                    res = _a.sent();
                                    report.deletedByTable[tableName] = (report.deletedByTable[tableName] || 0) + res.rowCount;
                                    return [3 /*break*/, 4];
                                case 3:
                                    e_4 = _a.sent();
                                    report.failures.push({ action: "DELETE FROM ".concat(tableName), error: e_4.message });
                                    return [3 /*break*/, 4];
                                case 4: return [2 /*return*/];
                            }
                        });
                    }); };
                    // Safely disable trigger for audit logs only inside the transaction scope
                    return [4 /*yield*/, client.query('ALTER TABLE audit_logs DISABLE TRIGGER audit_no_update')];
                case 11:
                    // Safely disable trigger for audit logs only inside the transaction scope
                    _a.sent();
                    if (!(policyIds.length > 0)) return [3 /*break*/, 14];
                    return [4 /*yield*/, deleteSafe('policy_commissions', 'policy_id', policyIds)];
                case 12:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('policies', 'id', policyIds)];
                case 13:
                    _a.sent();
                    _a.label = 14;
                case 14:
                    if (!(appIds.length > 0)) return [3 /*break*/, 18];
                    return [4 /*yield*/, client.query("SELECT lead_id FROM applications WHERE id = ANY($1)", [appIds])];
                case 15:
                    leads = (_a.sent()).rows;
                    leadIds = leads.map(function (l) { return l.lead_id; }).filter(function (id) { return id != null; });
                    return [4 /*yield*/, deleteSafe('leads', 'id', leadIds)];
                case 16:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('applications', 'id', appIds)];
                case 17:
                    _a.sent();
                    _a.label = 18;
                case 18: return [4 /*yield*/, deleteSafe('leads', 'email', EXACT_SYNTHETIC_EMAILS)];
                case 19:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('recruiting_candidates', 'email', EXACT_SYNTHETIC_EMAILS)];
                case 20:
                    _a.sent();
                    if (!(userIds.length > 0)) return [3 /*break*/, 34];
                    return [4 /*yield*/, deleteSafe('audit_logs', 'user_id', userIds)];
                case 21:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('activities', 'user_id', userIds)];
                case 22:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('agent_achievements', 'agent_id', userIds)];
                case 23:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('tasks', 'assigned_to_id', userIds)];
                case 24:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('tasks', 'created_by_id', userIds)];
                case 25:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('notes', 'created_by_id', userIds)];
                case 26:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('system_events', 'triggered_by', userIds)];
                case 27:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('system_notifications', 'user_id', userIds)];
                case 28:
                    _a.sent();
                    _a.label = 29;
                case 29:
                    _a.trys.push([29, 31, , 32]);
                    return [4 /*yield*/, client.query("UPDATE users SET manager_id = NULL WHERE manager_id = ANY($1)", [userIds])];
                case 30:
                    _a.sent();
                    return [3 /*break*/, 32];
                case 31:
                    e_1 = _a.sent();
                    report.failures.push({ action: "UPDATE users manager_id NULL", error: e_1.message });
                    return [3 /*break*/, 32];
                case 32: return [4 /*yield*/, deleteSafe('users', 'id', userIds)];
                case 33:
                    _a.sent();
                    _a.label = 34;
                case 34:
                    if (!(clientIds.length > 0)) return [3 /*break*/, 37];
                    return [4 /*yield*/, deleteSafe('notes', 'entity_id', clientIds)];
                case 35:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('clients', 'id', clientIds)];
                case 36:
                    _a.sent();
                    _a.label = 37;
                case 37:
                    if (!(carrierIds.length > 0)) return [3 /*break*/, 45];
                    _a.label = 38;
                case 38:
                    _a.trys.push([38, 44, , 45]);
                    return [4 /*yield*/, client.query("SELECT id FROM carrier_product_mappings WHERE carrier_id = ANY($1)", [carrierIds])];
                case 39:
                    mappings = (_a.sent()).rows;
                    mappingIds = mappings.map(function (m) { return m.id; });
                    if (!(mappingIds.length > 0)) return [3 /*break*/, 41];
                    return [4 /*yield*/, deleteSafe('compensation_schedules', 'carrier_product_mapping_id', mappingIds)];
                case 40:
                    _a.sent();
                    _a.label = 41;
                case 41: return [4 /*yield*/, deleteSafe('carrier_product_mappings', 'carrier_id', carrierIds)];
                case 42:
                    _a.sent();
                    return [4 /*yield*/, deleteSafe('carriers', 'id', carrierIds)];
                case 43:
                    _a.sent();
                    return [3 /*break*/, 45];
                case 44:
                    e_2 = _a.sent();
                    report.failures.push({ action: "Cascade delete carriers", error: e_2.message });
                    return [3 /*break*/, 45];
                case 45: 
                // Always re-enable trigger before evaluation/commit
                return [4 /*yield*/, client.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_no_update')];
                case 46:
                    // Always re-enable trigger before evaluation/commit
                    _a.sent();
                    if (!(report.failures.length > 0)) return [3 /*break*/, 48];
                    console.error('Failures encountered during execution. Rolling back entirely.');
                    return [4 /*yield*/, client.query('ROLLBACK')];
                case 47:
                    _a.sent();
                    report.transactionStatus = 'ROLLED_BACK';
                    return [3 /*break*/, 50];
                case 48: return [4 /*yield*/, client.query('COMMIT')];
                case 49:
                    _a.sent();
                    report.transactionStatus = 'COMMITTED';
                    console.log('Transaction committed successfully.');
                    _a.label = 50;
                case 50:
                    fs.writeFileSync('purge_results.json', JSON.stringify(report, null, 2));
                    return [3 /*break*/, 55];
                case 51:
                    e_3 = _a.sent();
                    report.failures.push({ action: 'General Execution', error: e_3.message });
                    return [4 /*yield*/, client.query('ROLLBACK').catch(function () { })];
                case 52:
                    _a.sent();
                    return [4 /*yield*/, client.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_no_update').catch(function () { })];
                case 53:
                    _a.sent();
                    report.transactionStatus = 'ROLLED_BACK';
                    fs.writeFileSync('purge_results.json', JSON.stringify(report, null, 2));
                    console.error('Fatal execution error:', e_3);
                    return [3 /*break*/, 55];
                case 54:
                    client.release();
                    pool.end();
                    return [7 /*endfinally*/];
                case 55: return [2 /*return*/];
            }
        });
    });
}
runPurge();
