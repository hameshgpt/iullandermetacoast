const fs = require('fs');
const files = [
  'app/api/agents/performance/route.ts',
  'app/api/recruiting/route.ts',
  'app/api/agency-records/route.ts',
  'app/api/achievements/live/route.ts',
  'app/api/persistency/route.ts',
  'app/api/search/route.ts'
];

for (const f of files) {
  if (fs.existsSync(f)) {
    let content = fs.readFileSync(f, 'utf8');
    if (!content.includes("export const dynamic = 'force-dynamic';")) {
      content = "export const dynamic = 'force-dynamic';\n" + content;
      fs.writeFileSync(f, content);
      console.log('Fixed', f);
    } else {
      console.log('Already fixed', f);
    }
  } else {
    console.log('File missing', f);
  }
}
