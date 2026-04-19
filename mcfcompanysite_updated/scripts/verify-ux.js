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
var test_1 = require("@playwright/test");
var pg_1 = require("pg");
var fs = __importStar(require("fs"));
var path = __importStar(require("path"));
var ARTIFACTS_DIR = '/Users/alexsiegel/.gemini/antigravity/artifacts';
if (!fs.existsSync(ARTIFACTS_DIR))
    fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
function run() {
    return __awaiter(this, void 0, void 0, function () {
        var pool, browser, context, page, dashboardText, hasWrittenPremium, hasAgencyGross, clientText, hasSoldToggle, carriers, carrierId, pipeApps, appStatus, clientId, pipePolicies, soldApps, soldPolicies, opsText, opsHasAgencyGross, checkPols, e_1;
        var _a, _b, _c, _d, _e, _f, _g, _h, _j;
        return __generator(this, function (_k) {
            switch (_k.label) {
                case 0:
                    pool = new pg_1.Pool({ connectionString: 'postgresql://localhost:5432/postgres' });
                    return [4 /*yield*/, test_1.chromium.launch({ headless: true })];
                case 1:
                    browser = _k.sent();
                    return [4 /*yield*/, browser.newContext()];
                case 2:
                    context = _k.sent();
                    return [4 /*yield*/, context.newPage()];
                case 3:
                    page = _k.sent();
                    console.log("=== STARTING VERIFICATION ===\n");
                    _k.label = 4;
                case 4:
                    _k.trys.push([4, 80, 81, 84]);
                    // 1. Agent Dashboard Verification
                    console.log("1. Verifying Agent Dashboard Visibility...");
                    return [4 /*yield*/, page.goto('http://localhost:3000/auth')];
                case 5:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="email"]', 'agent@mcf.local')];
                case 6:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="password"]', 'password123')];
                case 7:
                    _k.sent();
                    return [4 /*yield*/, page.click('button[type="submit"]')];
                case 8:
                    _k.sent();
                    return [4 /*yield*/, page.waitForURL('**/dashboard')];
                case 9:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(1000)];
                case 10:
                    _k.sent();
                    return [4 /*yield*/, page.screenshot({ path: path.join(ARTIFACTS_DIR, 'agent_dashboard.png') })];
                case 11:
                    _k.sent();
                    return [4 /*yield*/, page.evaluate(function () { return document.body.innerText; })];
                case 12:
                    dashboardText = _k.sent();
                    hasWrittenPremium = dashboardText.includes('Written Premium');
                    hasAgencyGross = dashboardText.includes('Agency Gross');
                    console.log("- 'Written Premium' visible: ".concat(hasWrittenPremium));
                    console.log("- 'Agency Gross' hidden: ".concat(!hasAgencyGross));
                    // 2. Add Client & Policy Verification (PIPELINE)
                    console.log("\n2. Verifying Add Client & Policy (Pipeline Inference)...");
                    return [4 /*yield*/, page.goto('http://localhost:3000/clients/new')];
                case 13:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(500)];
                case 14:
                    _k.sent();
                    return [4 /*yield*/, page.evaluate(function () { return document.body.innerText; })];
                case 15:
                    clientText = _k.sent();
                    hasSoldToggle = clientText.includes('Intake Mode') || clientText.includes('Sold Business');
                    console.log("- Pipeline vs Sold toggle missing: ".concat(!hasSoldToggle));
                    return [4 /*yield*/, page.fill('input[name="first_name"]', 'Tony')];
                case 16:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="last_name"]', 'Pipeline')];
                case 17:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="email"]', "tony.pipe.".concat(Date.now(), "@test.com"))];
                case 18:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="phone"]', '555-000-1111')];
                case 19:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="state"]', 'TX')];
                case 20:
                    _k.sent();
                    return [4 /*yield*/, pool.query('SELECT id FROM carriers LIMIT 1')];
                case 21:
                    carriers = _k.sent();
                    carrierId = carriers.rows[0].id;
                    return [4 /*yield*/, page.selectOption('select[name="carrier_id"]', carrierId)];
                case 22:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="product_type"]', 'TERM')];
                case 23:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="term_years"]', '10')];
                case 24:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="face_amount"]', '250000')];
                case 25:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="monthly_premium"]', '100')];
                case 26:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="paid_today"]', 'YES')];
                case 27:
                    _k.sent();
                    return [4 /*yield*/, page.screenshot({ path: path.join(ARTIFACTS_DIR, 'unified_form_filled.png') })];
                case 28:
                    _k.sent();
                    return [4 /*yield*/, page.click('button[type="submit"]')];
                case 29:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(2000)];
                case 30:
                    _k.sent(); // Wait for toast and redirect
                    return [4 /*yield*/, pool.query("\n      SELECT a.id, a.status, a.client_id \n      FROM applications a \n      JOIN clients c ON a.client_id = c.id \n      WHERE c.first_name = 'Tony' AND c.last_name = 'Pipeline'\n      ORDER BY a.created_at DESC LIMIT 1\n    ")];
                case 31:
                    pipeApps = _k.sent();
                    appStatus = (_a = pipeApps.rows[0]) === null || _a === void 0 ? void 0 : _a.status;
                    clientId = (_b = pipeApps.rows[0]) === null || _b === void 0 ? void 0 : _b.client_id;
                    console.log("- Db App Status for missing policy info: ".concat(appStatus, " (Expected: PENDING)"));
                    return [4 /*yield*/, pool.query("SELECT id FROM policies WHERE application_id = $1", [(_c = pipeApps.rows[0]) === null || _c === void 0 ? void 0 : _c.id])];
                case 32:
                    pipePolicies = _k.sent();
                    console.log("- Db Policy rows created: ".concat(pipePolicies.rowCount, " (Expected: 0)"));
                    // 3. Add New Policy for Client Verification (SOLD)
                    console.log("\n3. Verifying Add New Policy for Client (Sold Inference)...");
                    return [4 /*yield*/, page.goto("http://localhost:3000/clients/".concat(clientId))];
                case 33:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(500)];
                case 34:
                    _k.sent();
                    return [4 /*yield*/, page.click('text=Add New Policy for Client')];
                case 35:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(500)];
                case 36:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="carrier_id"]', carrierId)];
                case 37:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="product_type"]', 'TERM')];
                case 38:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="term_years"]', '20')];
                case 39:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="face_amount"]', '500000')];
                case 40:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="monthly_premium"]', '200')];
                case 41:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="policy_number"]', 'POL-SOLD-1234')];
                case 42:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="effective_date"]', '2026-05-01')];
                case 43:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="paid_today"]', 'YES')];
                case 44:
                    _k.sent();
                    return [4 /*yield*/, page.screenshot({ path: path.join(ARTIFACTS_DIR, 'add_policy_sold_filled.png') })];
                case 45:
                    _k.sent();
                    return [4 /*yield*/, page.click('button[type="submit"]')];
                case 46:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(2000)];
                case 47:
                    _k.sent();
                    return [4 /*yield*/, pool.query("\n      SELECT a.id, a.status \n      FROM applications a \n      WHERE a.client_id = $1\n      ORDER BY a.created_at DESC LIMIT 1\n    ", [clientId])];
                case 48:
                    soldApps = _k.sent();
                    console.log("- Db App Status with policy info: ".concat((_d = soldApps.rows[0]) === null || _d === void 0 ? void 0 : _d.status, " (Expected: APPROVED)"));
                    return [4 /*yield*/, pool.query("SELECT id, status FROM policies WHERE application_id = $1", [(_e = soldApps.rows[0]) === null || _e === void 0 ? void 0 : _e.id])];
                case 49:
                    soldPolicies = _k.sent();
                    console.log("- Db Policy Status: ".concat((_f = soldPolicies.rows[0]) === null || _f === void 0 ? void 0 : _f.status, " (Expected: PENDING_OPS_VERIFICATION)"));
                    // 4. Admin/Ops Visibility Verification
                    console.log("\n4. Verifying Admin Dashboard Visibility...");
                    // Logout first manually if needed, or clear cookies
                    return [4 /*yield*/, context.clearCookies()];
                case 50:
                    // Logout first manually if needed, or clear cookies
                    _k.sent();
                    return [4 /*yield*/, page.goto('http://localhost:3000/auth')];
                case 51:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="email"]', 'ops@mcf.local')];
                case 52:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="password"]', 'password123')];
                case 53:
                    _k.sent();
                    return [4 /*yield*/, page.click('button[type="submit"]')];
                case 54:
                    _k.sent();
                    return [4 /*yield*/, page.waitForURL('**/dashboard')];
                case 55:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(1000)];
                case 56:
                    _k.sent();
                    return [4 /*yield*/, page.screenshot({ path: path.join(ARTIFACTS_DIR, 'ops_dashboard.png') })];
                case 57:
                    _k.sent();
                    return [4 /*yield*/, page.evaluate(function () { return document.body.innerText; })];
                case 58:
                    opsText = _k.sent();
                    opsHasAgencyGross = opsText.includes('Agency Gross') || opsText.includes('Net Override');
                    console.log("- 'Agency Gross / Net Override' visible to OPS: ".concat(opsHasAgencyGross));
                    // 5. Mapping-Missing Verification
                    console.log("\n5. Verifying Missing Compensation Mapping...");
                    // Force a carrier to lose its mapping or pick an exotic product logic
                    // Let's create an application with WHOLE_LIFE standard which might not have mappings for random carrier.
                    return [4 /*yield*/, context.clearCookies()];
                case 59:
                    // Force a carrier to lose its mapping or pick an exotic product logic
                    // Let's create an application with WHOLE_LIFE standard which might not have mappings for random carrier.
                    _k.sent();
                    return [4 /*yield*/, page.goto('http://localhost:3000/auth')];
                case 60:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="email"]', 'agent@mcf.local')];
                case 61:
                    _k.sent(); // back to agent
                    return [4 /*yield*/, page.fill('input[name="password"]', 'password123')];
                case 62:
                    _k.sent();
                    return [4 /*yield*/, page.click('button[type="submit"]')];
                case 63:
                    _k.sent();
                    return [4 /*yield*/, page.waitForURL('**/dashboard')];
                case 64:
                    _k.sent();
                    return [4 /*yield*/, page.goto("http://localhost:3000/clients/".concat(clientId))];
                case 65:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(500)];
                case 66:
                    _k.sent();
                    return [4 /*yield*/, page.click('text=Add New Policy for Client')];
                case 67:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(500)];
                case 68:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="carrier_id"]', carrierId)];
                case 69:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="product_type"]', 'IUL')];
                case 70:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="face_amount"]', '1000000')];
                case 71:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="monthly_premium"]', '999')];
                case 72:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="policy_number"]', 'POL-UNMAPPED')];
                case 73:
                    _k.sent();
                    return [4 /*yield*/, page.fill('input[name="effective_date"]', '2026-06-01')];
                case 74:
                    _k.sent();
                    return [4 /*yield*/, page.selectOption('select[name="paid_today"]', 'YES')];
                case 75:
                    _k.sent();
                    return [4 /*yield*/, page.screenshot({ path: path.join(ARTIFACTS_DIR, 'unmapped_policy.png') })];
                case 76:
                    _k.sent();
                    return [4 /*yield*/, page.click('button[type="submit"]')];
                case 77:
                    _k.sent();
                    return [4 /*yield*/, page.waitForTimeout(2000)];
                case 78:
                    _k.sent();
                    return [4 /*yield*/, pool.query("\n      SELECT p.id, c.comp_status, c.estimated_agent_commission \n      FROM policies p \n      LEFT JOIN commissions c ON c.policy_id = p.id\n      WHERE p.encrypted_policy_number IS NOT NULL\n      ORDER BY p.created_at DESC LIMIT 1\n    ")];
                case 79:
                    checkPols = _k.sent();
                    console.log("- Policy ID checking unmapped: ".concat((_g = checkPols.rows[0]) === null || _g === void 0 ? void 0 : _g.id));
                    console.log("- Db Commission Status: ".concat((_h = checkPols.rows[0]) === null || _h === void 0 ? void 0 : _h.comp_status, " (Expected: NEEDS_REVIEW or similar zeroing)"));
                    console.log("- Found Agent Comm: ".concat((_j = checkPols.rows[0]) === null || _j === void 0 ? void 0 : _j.estimated_agent_commission));
                    console.log("\n=== VERIFICATION COMPLETE ===");
                    console.log("PASS: Execution Finished.");
                    return [3 /*break*/, 84];
                case 80:
                    e_1 = _k.sent();
                    console.error("ERROR DURING VERIFICATION:", e_1);
                    console.log("FAIL");
                    return [3 /*break*/, 84];
                case 81: return [4 /*yield*/, browser.close()];
                case 82:
                    _k.sent();
                    return [4 /*yield*/, pool.end()];
                case 83:
                    _k.sent();
                    return [7 /*endfinally*/];
                case 84: return [2 /*return*/];
            }
        });
    });
}
run();
