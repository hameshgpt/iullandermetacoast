const fs = require('fs');
const path = require('path');

function walk(dir) {
    let files = [];
    for (const f of fs.readdirSync(dir)) {
        const full = path.join(dir, f);
        if (fs.statSync(full).isDirectory()) files = files.concat(walk(full));
        else if (full.endsWith('route.ts')) files.push(full);
    }
    return files;
}

const files = walk('app/api');
let changedCount = 0;

for (const file of files) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Check if it has export const dynamic = 'force-dynamic'; at the top
    if (content.trim().startsWith("export const dynamic = 'force-dynamic';")) {
        // remove the first occurrence
        content = content.replace("export const dynamic = 'force-dynamic';", "");
        content = content.trim(); // remove empty newlines at top

        const lines = content.split('\n');
        let lastImportIdx = -1;
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].trim().startsWith('import ')) {
                lastImportIdx = i;
            }
        }

        if (lastImportIdx !== -1) {
            lines.splice(lastImportIdx + 1, 0, "\nexport const dynamic = 'force-dynamic';\n");
            fs.writeFileSync(file, lines.join('\n'));
            changedCount++;
        } else {
            lines.unshift("export const dynamic = 'force-dynamic';\n");
            fs.writeFileSync(file, lines.join('\n'));
            changedCount++;
        }
    }
}

console.log(`Moved export const dynamic in ${changedCount} files.`);
