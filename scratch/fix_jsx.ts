import * as fs from 'fs';
import * as path from 'path';

const file = path.join('/Users/alexsiegel/mcfcompanysite/app/(dashboard)/admin/marketing/call-reports/page.tsx');
let content = fs.readFileSync(file, 'utf8');

const regex = /\{activeTab === 'ingestion' && \(\s*<>\s*<div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">/g;
content = content.replace(regex, `{activeTab === 'ingestion' && (\n<div className="space-y-8">\n<div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">`);

const regex2 = /<\/div>\n\s*<\/div>\n\s*<\/>\n\s*\)}/g;
content = content.replace(regex2, `</div>\n</div>\n</div>\n)}`);

fs.writeFileSync(file, content);
console.log("Fixed page.tsx");
