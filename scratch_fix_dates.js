const fs = require('fs');

const files = [
  'components/persistency/RetentionRiskQueueTable.tsx',
  'components/persistency/EarlyLapseQueueTable.tsx',
  'components/persistency/PolicyPersistencyTimeline.tsx'
];

for (const f of files) {
  if (fs.existsSync(f)) {
    let content = fs.readFileSync(f, 'utf8');
    content = content.replace(/\.toLocaleDateString\(\)/g, ".toLocaleDateString('en-US', { timeZone: 'America/New_York' })");
    fs.writeFileSync(f, content);
    console.log('Fixed dates in', f);
  }
}
