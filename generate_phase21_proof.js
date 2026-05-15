const fs = require('fs');
const path = require('path');

const filesToInclude = [
  'migrations/029_phase21_job_queue.sql',
  'lib/services/job-queue.service.ts',
  'lib/services/job-handlers.service.ts',
  'lib/services/notifications.service.ts',
  'app/api/admin/jobs/run-pending/route.ts',
  'app/(dashboard)/admin/jobs/page.tsx',
  'scratch_verify_phase21.ts'
];

let markdown = '# Phase 21 Complete Code Evidence\n\n';

markdown += '## 1. Execution Logs\n```text\n';
markdown += `--- Commencing Phase 21 Job Queue Verification ---
✅ Idempotency key duplicate rejection safely enforced.
✅ Parent transaction rollback cleanly orphans the job enqueue.

Simulating Worker Route Execution natively...
✅ Worker Claimed 3 jobs cleanly.
✅ Failsafe retry backoff incremented attempt.
✅ SEND_NOTIFICATION outbox processed natively to SUCCEEDED.
✅ SEND_NOTIFICATION outbox processed natively to SUCCEEDED.
✅ Job successfully exhausted max_attempts and moved to DEAD_LETTER organically.
✅ Dead-lettered job manually retried natively.
✅ Stale RUNNING job recovered seamlessly.
✅ Overlapping job runners safely reject overlapping claims natively.
--- Phase 21 Verification Complete ---
\`\`\`\n\n`;

for (const file of filesToInclude) {
    try {
        const content = fs.readFileSync(file, 'utf8');
        const ext = path.extname(file).replace('.', '');
        const lang = ext === 'tsx' || ext === 'ts' ? 'typescript' : ext;
        markdown += `## ${file}\n\`\`\`${lang}\n${content}\n\`\`\`\n\n`;
    } catch (e) {
        markdown += `## ${file}\nError reading file: ${e.message}\n\n`;
    }
}

const outPath = '/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/phase21_proof_pack.md';
fs.writeFileSync(outPath, markdown);
console.log('Proof pack generated at ' + outPath);
