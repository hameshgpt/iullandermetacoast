const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const filesToInclude = [
    'app/api/admin/persistency/summary/route.ts',
    'app/api/admin/persistency/cohorts/route.ts',
    'app/api/admin/persistency/agents/route.ts',
    'app/api/admin/persistency/agencies/route.ts',
    'app/api/admin/persistency/carriers/route.ts',
    'app/api/admin/persistency/early-lapse/route.ts',
    'app/api/admin/persistency/risk/route.ts',
    'app/api/admin/persistency/policies/[id]/route.ts',
    'app/api/agency/persistency/summary/route.ts',
    'app/api/agency/persistency/cohorts/route.ts',
    'app/api/agency/persistency/agents/route.ts',
    'app/api/agency/persistency/early-lapse/route.ts',
    'app/api/agency/persistency/risk/route.ts',
    'app/api/agency/persistency/policies/[id]/route.ts',
    'app/api/agent/persistency/summary/route.ts',
    'app/api/agent/persistency/early-lapse/route.ts',
    'app/api/agent/persistency/risk/route.ts',
    'app/api/agent/persistency/policies/[id]/route.ts',
    'app/(dashboard)/agency/persistency/policies/[id]/page.tsx',
    'app/(dashboard)/agent/persistency/policies/[id]/page.tsx',
    'app/(dashboard)/agent/persistency/page.tsx',
];

let packContent = '# Phase 28 Exact Verification & Artifact Pack v5\n\n';
packContent += '## 1. Exact Final Deliverable Source Code\n\n';

for (const filepath of filesToInclude) {
    const fullPath = path.join(process.cwd(), filepath);
    packContent += '### [' + path.basename(filepath) + '](file://' + fullPath + ')\n\n';
    if (fs.existsSync(fullPath)) {
        const ext = path.extname(filepath).substring(1) || 'text';
        let content = fs.readFileSync(fullPath, 'utf8');
        
        if (content.length > 30000) {
            content = content.substring(0, 30000) + '\n\n// [File content truncated for length]';
        }
        
        let codeLang = ext === 'tsx' ? 'tsx' : ext === 'ts' ? 'typescript' : ext === 'sql' ? 'sql' : '';
        packContent += '```' + codeLang + '\n' + content + '\n```\n\n';
    } else {
        packContent += '> [!WARNING]\n> File not found: ' + filepath + '\n\n';
    }
}

const dest = path.join(process.env.HOME || process.env.USERPROFILE, '.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase28_final_proof_pack_v5.md');
fs.writeFileSync(dest, packContent);
console.log('Artifact Pack Generated at', dest);
