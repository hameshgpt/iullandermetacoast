const http = require('http');
fetch('http://localhost:3000/api/admin/agencies/11111111-1111-1111-1111-111111111111/users/e64ded28-5b58-47b2-b004-b98c0a8d8a9c/comp', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    "contract_assignment_type": "INTERNAL_PAYOUT",
    "effective_start_date": "2026-05-17",
    "phase53_run_id": "internal_comp_proof_run",
    "template_id": "8f43c05f-d076-4919-bec9-6bbe00a57a3d"
  })
}).then(res => res.json()).then(console.log).catch(console.error);
