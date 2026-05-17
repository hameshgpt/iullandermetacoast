const fs = require('fs');

function rewriteInternal() {
    let content = fs.readFileSync('tmp_internal_ui.tsx', 'utf8');

    // Add state variables
    const stateRegex = /const \[selectedTemplateId, setSelectedTemplateId\] = useState\(''\);/;
    content = content.replace(stateRegex, 
        `const [managerPersonalPercent, setManagerPersonalPercent] = useState('');\n    const [managerOverridePercent, setManagerOverridePercent] = useState('');\n    const [agentPersonalPercent, setAgentPersonalPercent] = useState('35');\n    const [selectedTemplateId, setSelectedTemplateId] = useState('');`);

    // Reset state in selection
    content = content.replace(/setSelectedTemplateId\(''\);/g, `setSelectedTemplateId(''); setManagerPersonalPercent(''); setManagerOverridePercent(''); setAgentPersonalPercent('35');`);

    // Rewrite handlePreview
    const previewPayloadRegex = /if \(activeTab === 'BULK'\) \{[\s\n]+const payloadTemplateId = isManager \? selectedTemplateId : defaultAgentTemplate\?\.id;[\s\n]+if \(!payloadTemplateId\) throw new Error\('No template selected'\);[\s\n]+const res = await fetch.*?body: JSON\.stringify\(\{[\s\n]+template_id: payloadTemplateId,/s;

    const newPreviewPayload = `if (activeTab === 'BULK') {
                let pbody: any = {
                    contract_assignment_type: assignmentType,
                    effective_start_date: startDate,
                    mode: 'preview'
                };
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    pbody.manager_personal_payout_percent = managerPersonalPercent;
                    pbody.manager_override_percent = managerOverridePercent;
                } else {
                    pbody.payout_percent = agentPersonalPercent;
                    pbody.payout_role = 'AGENT';
                }
                const res = await fetch(\`/api/admin/agencies/\${orgId}/users/\${targetUserId}/comp\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(pbody)`;

    content = content.replace(previewPayloadRegex, newPreviewPayload);

    // Rewrite handleSubmit
    const submitPayloadRegex = /if \(activeTab === 'BULK'\) \{[\s\n]+const payloadTemplateId = isManager \? selectedTemplateId : defaultAgentTemplate\?\.id;[\s\n]+if \(!payloadTemplateId\) throw new Error\('No template selected or default template not found'\);[\s\n]+payload\.template_id = payloadTemplateId;[\s\n]+\} else \{[\s\n]+if \(!carrierId \|\| !carrierProductName \|\| !manualPayoutPercent\) \{[\s\n]+throw new Error\('Please fill out all manual override fields'\);[\s\n]+\}[\s\n]+payload\.carrier_id = carrierId;[\s\n]+payload\.carrier_product_name = carrierProductName;[\s\n]+payload\.product_type = productType;[\s\n]+payload\.payout_percent = manualPayoutPercent;[\s\n]+payload\.payout_role = isManager \? 'MANAGER' : 'AGENT';[\s\n]+\}/s;

    const newSubmitPayload = `if (activeTab === 'BULK') {
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    payload.manager_personal_payout_percent = managerPersonalPercent;
                    payload.manager_override_percent = managerOverridePercent;
                } else {
                    payload.payout_percent = agentPersonalPercent;
                    payload.payout_role = 'AGENT';
                }
            } else {
                if (!carrierId || !carrierProductName) {
                    throw new Error('Please fill out all manual override fields');
                }
                payload.carrier_id = carrierId;
                payload.carrier_product_name = carrierProductName;
                payload.product_type = productType;
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    payload.manager_personal_payout_percent = managerPersonalPercent;
                    payload.manager_override_percent = managerOverridePercent;
                } else {
                    if (!manualPayoutPercent) throw new Error('Please fill out payout percent');
                    payload.payout_percent = manualPayoutPercent;
                    payload.payout_role = 'AGENT';
                }
            }`;

    content = content.replace(submitPayloadRegex, newSubmitPayload);

    // Rewrite Form Fields (Bulk)
    const bulkFieldsRegex = /\{!isManager \? \([\s\n]+<div className="bg-slate-50 border rounded-lg p-4">[\s\n]+<h4 className="text-sm font-medium text-slate-800 mb-1">Internal Agent Standard Payout<\/h4>.*?<\/div>[\s\n]+\) : \([\s\n]+<div>[\s\n]+<label className="block text-\[12px\] font-medium text-slate-500 mb-1\.5">Internal Manager Payout Options<\/label>[\s\n]+<select required value=\{selectedTemplateId\} onChange=\{e => setSelectedTemplateId\(e\.target\.value\)\} className="w-full sm:w-1\/2 border rounded-lg p-2\.5 text-\[14px\]">.*?<\/select>[\s\n]+<\/div>[\s\n]+\}/s;

    const newBulkFields = `{!isManager ? (
                                    <div>
                                        <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Internal Agent Payout</label>
                                        <select required value={agentPersonalPercent} onChange={e => setAgentPersonalPercent(e.target.value)} className="w-full sm:w-1/2 border rounded-lg p-2.5 text-[14px]">
                                            <option value="">-- Select --</option>
                                            <option value="35">35%</option>
                                            <option value="40">40%</option>
                                            <option value="45">45%</option>
                                            <option value="50">50%</option>
                                        </select>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Personal Production Payout %</label>
                                            <select required value={managerPersonalPercent} onChange={e => setManagerPersonalPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                                <option value="">-- Select --</option>
                                                {[40, 45, 50, 55, 60, 65, 70, 75, 80].map(v => <option key={v} value={v}>{v}%</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Override on Assigned Agents %</label>
                                            <select required value={managerOverridePercent} onChange={e => setManagerOverridePercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                                <option value="">-- Select --</option>
                                                {[5, 10, 15, 20, 25].map(v => <option key={v} value={v}>{v}%</option>)}
                                            </select>
                                        </div>
                                    </div>
                                )}`;

    content = content.replace(bulkFieldsRegex, newBulkFields);

    // Rewrite Form Fields (Manual)
    const manualFieldsRegex = /<div className="col-span-2 sm:col-span-1">[\s\n]+<label className="block text-\[12px\] font-medium text-slate-500 mb-1\.5">Payout %<\/label>[\s\n]+<input required type="number" min="0" step="0\.1" value=\{manualPayoutPercent\} onChange=\{e => setManualPayoutPercent\(e\.target\.value\)\} className="w-full border rounded-lg p-2\.5 text-\[14px\]" \/>[\s\n]+<\/div>/s;

    const newManualFields = `{isManager ? (
                                        <>
                                            <div className="col-span-2 sm:col-span-1">
                                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Personal Production Payout %</label>
                                                <input required type="number" min="0" step="0.1" value={managerPersonalPercent} onChange={e => setManagerPersonalPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                            </div>
                                            <div className="col-span-2 sm:col-span-1">
                                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Override on Assigned Agents %</label>
                                                <input required type="number" min="0" step="0.1" value={managerOverridePercent} onChange={e => setManagerOverridePercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                            </div>
                                        </>
                                    ) : (
                                        <div className="col-span-2 sm:col-span-1">
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Agent Personal Payout %</label>
                                            <input required type="number" min="0" step="0.1" value={manualPayoutPercent} onChange={e => setManualPayoutPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                        </div>
                                    )}`;

    content = content.replace(manualFieldsRegex, newManualFields);

    // Rewrite Preview Table Head
    const previewHeadRegex = /<th className="px-4 py-2 whitespace-nowrap text-right">Selected Payout %<\/th>[\s\n]+\{isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Projected Override<\/th>\}/s;

    const newPreviewHead = `<th className="px-4 py-2 whitespace-nowrap text-right">Agent Personal %</th>
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Personal %</th>}
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Override %</th>}
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Total Used %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Remaining Spread %</th>`;

    content = content.replace(previewHeadRegex, newPreviewHead);

    // Rewrite Preview Table Body
    const previewBodyRegex = /<td className="px-4 py-3 whitespace-nowrap text-right font-medium text-brand-navy">[\s\n]+\{r\.final_payout_percent\}\%[\s\n]+<\/td>[\s\n]+\{isManager && \([\s\n]+<td className="px-4 py-3 whitespace-nowrap text-right text-emerald-600 font-medium">[\s\n]+\{r\.effectiveCap !== null \? \(r\.final_payout_percent - defaultAgentPayout\)\.toFixed\(1\) : '0\.0'\}\%[\s\n]+<\/td>[\s\n]+\)\}/s;

    const newPreviewBody = `<td className="px-4 py-3 whitespace-nowrap text-right font-medium text-brand-navy">
                                                            {r.agentPercent ?? 0}%
                                                        </td>
                                                        {isManager && (
                                                            <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-brand-navy">
                                                                {r.managerPersonalPercent ?? 0}%
                                                            </td>
                                                        )}
                                                        {isManager && (
                                                            <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-emerald-600">
                                                                {r.managerOverridePercent ?? 0}%
                                                            </td>
                                                        )}
                                                        <td className="px-4 py-3 whitespace-nowrap text-right font-medium">
                                                            {r.totalUsed ?? 0}%
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap text-right font-medium">
                                                            {r.remainingSpread ?? 0}%
                                                        </td>`;

    content = content.replace(previewBodyRegex, newPreviewBody);

    // Rewrite Current Rules Table Head
    const ruleHeadRegex = /<th className="px-4 py-3 whitespace-nowrap text-right">User Payout %<\/th>[\s\n]+<th className="px-4 py-3 whitespace-nowrap text-right">Advance Months<\/th>/s;
    const newRuleHead = `<th className="px-4 py-3 whitespace-nowrap text-right">Payout %</th>
                                                <th className="px-4 py-3 whitespace-nowrap text-right">Role</th>
                                                <th className="px-4 py-3 whitespace-nowrap text-right">Advance Months</th>`;
    content = content.replace(ruleHeadRegex, newRuleHead);

    // Rewrite Current Rules Table Body
    const ruleBodyRegex = /<td className="px-4 py-4 whitespace-nowrap text-right font-medium text-brand-navy">[\s\n]+\{Number\(rule\.payout_percent\)\}%[\s\n]+<\/td>[\s\n]+<td className="px-4 py-4 whitespace-nowrap text-right text-slate-500">[\s\n]+\{rule\.advance_months\}[\s\n]+<\/td>/s;
    const newRuleBody = `<td className="px-4 py-4 whitespace-nowrap text-right font-medium text-brand-navy">
                                                    {Number(rule.payout_percent)}%
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap text-right text-slate-500">
                                                    {rule.payout_role === 'MANAGER_OVERRIDE' ? 'Override' : 'Personal'}
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap text-right text-slate-500">
                                                    {rule.advance_months}
                                                </td>`;
    content = content.replace(ruleBodyRegex, newRuleBody);


    fs.writeFileSync('app/(dashboard)/admin/internal-team/comp/page.tsx', content, 'utf8');
}

function rewriteAgency() {
    let content = fs.readFileSync('tmp_agency_ui.tsx', 'utf8');

    // Add state variables
    const stateRegex = /const \[selectedTemplateId, setSelectedTemplateId\] = useState\(''\);/;
    content = content.replace(stateRegex, 
        `const [managerPersonalPercent, setManagerPersonalPercent] = useState('');\n    const [managerOverridePercent, setManagerOverridePercent] = useState('');\n    const [agentPersonalPercent, setAgentPersonalPercent] = useState('');\n    const [selectedTemplateId, setSelectedTemplateId] = useState('');`);

    // Reset state in selection
    content = content.replace(/setSelectedTemplateId\(''\);/g, `setSelectedTemplateId(''); setManagerPersonalPercent(''); setManagerOverridePercent(''); setAgentPersonalPercent('');`);

    // Rewrite handlePreview
    const previewPayloadRegex = /if \(activeTab === 'BULK'\) \{[\s\n]+if \(!selectedTemplateId\) throw new Error\('No template selected'\);[\s\n]+const res = await fetch.*?body: JSON\.stringify\(\{[\s\n]+template_id: selectedTemplateId,/s;

    const newPreviewPayload = `if (activeTab === 'BULK') {
                let pbody: any = {
                    contract_assignment_type: assignmentType,
                    effective_start_date: startDate,
                    mode: 'preview'
                };
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    pbody.manager_personal_payout_percent = managerPersonalPercent;
                    pbody.manager_override_percent = managerOverridePercent;
                } else {
                    if (!agentPersonalPercent) throw new Error('Select agent payout percent');
                    pbody.payout_percent = agentPersonalPercent;
                    pbody.payout_role = 'AGENT';
                }
                const res = await fetch(\`/api/admin/agencies/\${orgId}/users/\${targetUserId}/comp\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(pbody)`;

    content = content.replace(previewPayloadRegex, newPreviewPayload);

    // Rewrite handleSubmit
    const submitPayloadRegex = /if \(activeTab === 'BULK'\) \{[\s\n]+if \(!selectedTemplateId\) throw new Error\('No template selected'\);[\s\n]+payload\.template_id = selectedTemplateId;[\s\n]+\} else \{[\s\n]+if \(!carrierId \|\| !carrierProductName \|\| !manualPayoutPercent\) \{[\s\n]+throw new Error\('Please fill out all manual override fields'\);[\s\n]+\}[\s\n]+payload\.carrier_id = carrierId;[\s\n]+payload\.carrier_product_name = carrierProductName;[\s\n]+payload\.product_type = productType;[\s\n]+payload\.payout_percent = manualPayoutPercent;[\s\n]+payload\.payout_role = isManager \? 'MANAGER' : 'AGENT';[\s\n]+\}/s;

    const newSubmitPayload = `if (activeTab === 'BULK') {
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    payload.manager_personal_payout_percent = managerPersonalPercent;
                    payload.manager_override_percent = managerOverridePercent;
                } else {
                    if (!agentPersonalPercent) throw new Error('Select agent payout percent');
                    payload.payout_percent = agentPersonalPercent;
                    payload.payout_role = 'AGENT';
                }
            } else {
                if (!carrierId || !carrierProductName) {
                    throw new Error('Please fill out all manual override fields');
                }
                payload.carrier_id = carrierId;
                payload.carrier_product_name = carrierProductName;
                payload.product_type = productType;
                if (isManager) {
                    if (!managerPersonalPercent || !managerOverridePercent) throw new Error('Select both manager percentages');
                    payload.manager_personal_payout_percent = managerPersonalPercent;
                    payload.manager_override_percent = managerOverridePercent;
                } else {
                    if (!manualPayoutPercent) throw new Error('Please fill out payout percent');
                    payload.payout_percent = manualPayoutPercent;
                    payload.payout_role = 'AGENT';
                }
            }`;

    content = content.replace(submitPayloadRegex, newSubmitPayload);

    // Rewrite Form Fields (Bulk)
    const bulkFieldsRegex = /<div>[\s\n]+<label className="block text-\[12px\] font-medium text-slate-500 mb-1\.5">\{isManager \? 'Manager Payout Options' : 'Agent Payout Options'\}<\/label>[\s\n]+<select required value=\{selectedTemplateId\} onChange=\{e => setSelectedTemplateId\(e\.target\.value\)\} className="w-full sm:w-1\/2 border rounded-lg p-2\.5 text-\[14px\]">.*?<\/select>[\s\n]+<\/div>/s;

    const newBulkFields = `{!isManager ? (
                                    <div>
                                        <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Agent Personal Payout %</label>
                                        <input required type="number" min="0" step="0.1" value={agentPersonalPercent} onChange={e => setAgentPersonalPercent(e.target.value)} className="w-full sm:w-1/2 border rounded-lg p-2.5 text-[14px]" />
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Personal Production Payout %</label>
                                            <input required type="number" min="0" step="0.1" value={managerPersonalPercent} onChange={e => setManagerPersonalPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                        </div>
                                        <div>
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Override on Assigned Agents %</label>
                                            <input required type="number" min="0" step="0.1" value={managerOverridePercent} onChange={e => setManagerOverridePercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                        </div>
                                    </div>
                                )}`;

    content = content.replace(bulkFieldsRegex, newBulkFields);

    // Rewrite Form Fields (Manual)
    const manualFieldsRegex = /<div className="col-span-2 sm:col-span-1">[\s\n]+<label className="block text-\[12px\] font-medium text-slate-500 mb-1\.5">Payout %<\/label>[\s\n]+<input required type="number" min="0" step="0\.1" value=\{manualPayoutPercent\} onChange=\{e => setManualPayoutPercent\(e\.target\.value\)\} className="w-full border rounded-lg p-2\.5 text-\[14px\]" \/>[\s\n]+<\/div>/s;

    const newManualFields = `{isManager ? (
                                        <>
                                            <div className="col-span-2 sm:col-span-1">
                                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Personal Production Payout %</label>
                                                <input required type="number" min="0" step="0.1" value={managerPersonalPercent} onChange={e => setManagerPersonalPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                            </div>
                                            <div className="col-span-2 sm:col-span-1">
                                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Override on Assigned Agents %</label>
                                                <input required type="number" min="0" step="0.1" value={managerOverridePercent} onChange={e => setManagerOverridePercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                            </div>
                                        </>
                                    ) : (
                                        <div className="col-span-2 sm:col-span-1">
                                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Agent Personal Payout %</label>
                                            <input required type="number" min="0" step="0.1" value={manualPayoutPercent} onChange={e => setManualPayoutPercent(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                                        </div>
                                    )}`;

    content = content.replace(manualFieldsRegex, newManualFields);

    // Rewrite Preview Table Head
    const previewHeadRegex = /<th className="px-4 py-2 whitespace-nowrap text-right">Selected Payout %<\/th>[\s\n]+\{isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Projected Override<\/th>\}/s;

    const newPreviewHead = `<th className="px-4 py-2 whitespace-nowrap text-right">Agent Personal %</th>
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Personal %</th>}
                                                        {isManager && <th className="px-4 py-2 whitespace-nowrap text-right">Manager Override %</th>}
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Total Used %</th>
                                                        <th className="px-4 py-2 whitespace-nowrap text-right">Remaining Spread %</th>`;

    content = content.replace(previewHeadRegex, newPreviewHead);

    // Rewrite Preview Table Body
    const previewBodyRegex = /<td className="px-4 py-3 whitespace-nowrap text-right font-medium text-brand-navy">[\s\n]+\{r\.final_payout_percent\}\%[\s\n]+<\/td>[\s\n]+\{isManager && \([\s\n]+<td className="px-4 py-3 whitespace-nowrap text-right text-emerald-600 font-medium">[\s\n]+\{r\.effectiveCap !== null \? \(r\.final_payout_percent - 50\)\.toFixed\(1\) : '0\.0'\}\%[\s\n]+<\/td>[\s\n]+\)\}/s;

    const newPreviewBody = `<td className="px-4 py-3 whitespace-nowrap text-right font-medium text-brand-navy">
                                                            {r.agentPercent ?? 0}%
                                                        </td>
                                                        {isManager && (
                                                            <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-brand-navy">
                                                                {r.managerPersonalPercent ?? 0}%
                                                            </td>
                                                        )}
                                                        {isManager && (
                                                            <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-emerald-600">
                                                                {r.managerOverridePercent ?? 0}%
                                                            </td>
                                                        )}
                                                        <td className="px-4 py-3 whitespace-nowrap text-right font-medium">
                                                            {r.totalUsed ?? 0}%
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap text-right font-medium">
                                                            {r.remainingSpread ?? 0}%
                                                        </td>`;

    content = content.replace(previewBodyRegex, newPreviewBody);

    // Rewrite Current Rules Table Head
    const ruleHeadRegex = /<th className="px-4 py-3 whitespace-nowrap text-right">User Payout %<\/th>[\s\n]+<th className="px-4 py-3 whitespace-nowrap text-right">Advance Months<\/th>/s;
    const newRuleHead = `<th className="px-4 py-3 whitespace-nowrap text-right">Payout %</th>
                                                <th className="px-4 py-3 whitespace-nowrap text-right">Role</th>
                                                <th className="px-4 py-3 whitespace-nowrap text-right">Advance Months</th>`;
    content = content.replace(ruleHeadRegex, newRuleHead);

    // Rewrite Current Rules Table Body
    const ruleBodyRegex = /<td className="px-4 py-4 whitespace-nowrap text-right font-medium text-brand-navy">[\s\n]+\{Number\(rule\.payout_percent\)\}%[\s\n]+<\/td>[\s\n]+<td className="px-4 py-4 whitespace-nowrap text-right text-slate-500">[\s\n]+\{rule\.advance_months\}[\s\n]+<\/td>/s;
    const newRuleBody = `<td className="px-4 py-4 whitespace-nowrap text-right font-medium text-brand-navy">
                                                    {Number(rule.payout_percent)}%
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap text-right text-slate-500">
                                                    {rule.payout_role === 'MANAGER_OVERRIDE' ? 'Override' : 'Personal'}
                                                </td>
                                                <td className="px-4 py-4 whitespace-nowrap text-right text-slate-500">
                                                    {rule.advance_months}
                                                </td>`;
    content = content.replace(ruleBodyRegex, newRuleBody);

    fs.writeFileSync('app/(dashboard)/agency/compensation/page.tsx', content, 'utf8');
}

rewriteInternal();
rewriteAgency();
console.log('Successfully rewrote UI components');
