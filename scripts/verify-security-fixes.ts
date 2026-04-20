import fs from 'fs';
import path from 'path';

console.log('--- MCF Security & Hardening Static Properties Verification ---\n');

let globalPassed = true;

// --- Helper Functions ---

const readFileSafe = (relPath: string): string | null => {
    try {
        return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    } catch {
        return null;
    }
};

const logResult = (ruleName: string, status: 'PASS' | 'WARN' | 'FAIL', details?: string) => {
    console.log(`${status}: ${ruleName}`);
    if (details) {
        console.log(`      -> ${details}`);
    }
    if (status === 'FAIL') {
        globalPassed = false;
    }
};

const extractHandlerBody = (content: string): string | null => {
    const match = content.match(/export (const|async function)\s+(GET|POST|PUT|DELETE|PATCH)[^{]*{([\s\S]+)/);
    return match ? match[3] : null;
};

const checkTopLevelDenial = (content: string): boolean => {
    const handlerBody = extractHandlerBody(content);
    if (!handlerBody) return false;
    
    // Check only the immediate top 500 characters of the handler to guarantee it's a boundary block
    const topLevelBlock = handlerBody.slice(0, 500);
    return /return\s+(new\s+)?(NextResponse|Response)[^;]+status:\s*(401|403|404|405|410)/.test(topLevelBlock) ||
           /throw new(?: \w+\.)?(Api|Http|Auth|ValidationError)/i.test(topLevelBlock) ||
           /await\s+(requireUser|requireAuth)\(\)/.test(topLevelBlock);
};

// --- Core Verification Scans ---

async function runVerification() {
    try {
        // 1. Protected admin and cron routes fail closed
        const healthRoute = readFileSafe('app/api/admin/health/route.ts');
        if (!healthRoute) {
            logResult('Admin health route fail-closed verification', 'PASS', 'route absent');
        } else {
            const hasMissingDenial = /if\s*\(\s*!secret\s*\)/.test(healthRoute) || /if\s*\(\s*!process\.env\.ADMIN_TOKEN\s*\)/.test(healthRoute);
            const comparesToken = /ADMIN_TOKEN/.test(healthRoute) && /(!==|!=|===|==)/.test(healthRoute);
            const status = (hasMissingDenial && comparesToken) ? 'PASS' : 'FAIL';
            logResult('Admin health route fail-closed verification', status, status === 'FAIL' ? 'Missing explicit environmental denial path or comparison check' : undefined);
        }

        const cronRoute = readFileSafe('app/api/cron/sla-check/route.ts');
        if (!cronRoute) {
            logResult('Cron SLA route fail-closed verification', 'PASS', 'route absent');
        } else {
            const cronHasMissingDenial = /if\s*\(\s*!secret\s*\)/.test(cronRoute) || /if\s*\(\s*!process\.env\.VERCEL_CRON_SECRET\s*\)/.test(cronRoute);
            const cronComparesToken = /VERCEL_CRON_SECRET/.test(cronRoute) && /(!==|!=|===|==|\.get\()/.test(cronRoute);
            const status = (cronHasMissingDenial && cronComparesToken) ? 'PASS' : 'FAIL';
            logResult('Cron SLA route fail-closed verification', status, status === 'FAIL' ? 'Missing explicit environmental denial path or comparison check' : undefined);
        }

        // 2. Removed / disabled risky route verification
        const riskyRoutes = ['app/api/test-deals/route.ts', 'app/api/meta-conversion/route.ts'];
        for (const routePath of riskyRoutes) {
            const content = readFileSafe(routePath);
            if (!content) {
                logResult(`${routePath} disabled proxy verification`, 'PASS', 'route absent');
            } else if (checkTopLevelDenial(content)) {
                logResult(`${routePath} disabled proxy verification`, 'PASS', 'visible early denial boundary found');
            } else {
                logResult(`${routePath} disabled proxy verification`, 'FAIL', 'visible route still appears public and active');
            }
        }

        // 3. Carrier route protection verification
        const carriersRoute = readFileSafe('app/api/public/carriers/route.ts');
        if (!carriersRoute) {
            logResult('Carriers route compensation data protection', 'PASS', 'route absent');
        } else {
            const hasAuthGate = checkTopLevelDenial(carriersRoute);
            const safelyOmitsFields = !carriersRoute.includes('agency_commission_rate') 
                                   && !carriersRoute.includes('advanceable_months')
                                   && !carriersRoute.includes('default_agent_commission_rate');
            
            if (hasAuthGate) {
                logResult('Carriers route compensation data protection', 'PASS', 'visible auth boundary exists near route entry');
            } else if (safelyOmitsFields) {
                logResult('Carriers route compensation data protection', 'WARN', 'no obvious sensitive fields in top-level route file, but helper-based serialization cannot be ruled out statically');
            } else {
                logResult('Carriers route compensation data protection', 'FAIL', 'visible route still appears public and actively references sensitive compensation fields');
            }
        }

        // 4. Agent scope hardening verification
        const leadsService = readFileSafe('lib/services/leads.service.ts');
        const explicitlyOverwrites = leadsService ? /(scopedFilters|filters)\.agentId\s*=\s*user\.id/.test(leadsService) : false;
        const strictlyRejects = leadsService ? /user\.id\s*!==\s*(scopedFilters|filters)\.agentId/.test(leadsService) : false;
        
        const caService = readFileSafe('lib/services/contact-attempts.service.ts');
        const relationalSecured = caService ? (/enforceAgentOwnershipScope/.test(caService) || /user\.role\s*===\s*['"]AGENT['"]/.test(caService)) : false;

        const scopeStatus = ((explicitlyOverwrites || strictlyRejects) && relationalSecured) ? 'PASS' : 'FAIL';
        logResult('AGENT scope relational boundary enforcement', scopeStatus, scopeStatus === 'FAIL' ? 'Cannot statically verify agent ownership overrides across relationship queries' : undefined);

        // 5. Public apply flow verification
        const applyRoute = readFileSafe('app/api/public/apply/route.ts');
        if (!applyRoute) {
            logResult('Public apply flow conversion binding verification', 'PASS', 'route absent');
        } else {
            const hasValidation = /parse|400|validation/i.test(applyRoute);
            const handlerBody = extractHandlerBody(applyRoute) || applyRoute;
            
            const insertMatch = handlerBody.match(/(insert|create|save|ingest)/i);
            const fetchMatch = handlerBody.match(/fetch|conversion/i);
            
            const isCoupledAfterDB = insertMatch && fetchMatch && Number(fetchMatch.index) > Number(insertMatch.index);

            if (hasValidation && isCoupledAfterDB) {
                logResult('Public apply flow conversion binding verification', 'PASS', 'input validated and conversions occur chronologically after persist actions');
            } else if (hasValidation && fetchMatch) {
                logResult('Public apply flow conversion binding verification', 'WARN', 'validation and conversion exist, but chronological binding structural proof is weak');
            } else {
                logResult('Public apply flow conversion binding verification', 'FAIL', 'missing clear validation or conversions appear heavily uncoupled');
            }
        }

        // 6. Raw internal error leakage verification
        const routesToCheck = ['app/api/clients/route.ts', 'app/api/leads/route.ts', 'app/api/notes/route.ts', 'app/api/commissions/route.ts'];
        let foundLeakage = false;
        for (const r of routesToCheck) {
            const content = readFileSafe(r);
            if (content && /(message|details):\s*(e|error)\.message\s*(}|$|,)/.test(content)) {
                foundLeakage = true;
            }
        }
        
        logResult('Client-facing native error masking verification', foundLeakage ? 'FAIL' : 'PASS', foundLeakage ? 'Found unfiltered `e.message` serialized dynamically' : undefined);

        // 7. Runtime probe mode
        console.log('\n--- Optional Local Runtime Probes ---');
        const endpointsToProbe = [
            { path: '/api/test-deals', method: 'POST' },
            { path: '/api/meta-conversion', method: 'POST' },
            { path: '/api/public/carriers', method: 'GET' }
        ];

        for (const { path, method } of endpointsToProbe) {
            try {
                const res = await fetch(`http://localhost:3000${path}`, { method });
                if ([401, 403, 404, 405, 410].includes(res.status)) {
                    logResult(`Runtime Probe: ${path}`, 'PASS', `denied or absent as expected (HTTP ${res.status})`);
                } else if (res.status === 500) {
                    logResult(`Runtime Probe: ${path}`, 'FAIL', `unexpectedly responded with HTTP 500 (Unhandled fallback)`);
                } else {
                    logResult(`Runtime Probe: ${path}`, 'FAIL', `unexpectedly responded with HTTP ${res.status}`);
                }
            } catch (err: any) {
                if (err.cause?.code === 'ECONNREFUSED' || err.message.includes('fetch failed')) {
                    console.log(`SKIP: Runtime Probe: ${path}      -> localhost unavailable`);
                } else {
                    logResult(`Runtime Probe: ${path}`, 'FAIL', `failed exploring network layer - ${err.message}`);
                }
            }
        }

        if (!globalPassed) {
            console.error('\n--> VERIFICATION FAILED. Some static or runtime checks did not pass the tighter security property constraints.');
            process.exit(1);
        } else {
            console.log('\n--> Lightweight static verification completed.');
            console.log('    (Note: This is a static heuristic check, not a full security proof. Complete invariants like RLS cannot be mathematically guaranteed offline).');
        }
        
    } catch (err: any) {
        console.error('Fatal static verification failure:', err.message);
        process.exit(1);
    }
}

runVerification();
