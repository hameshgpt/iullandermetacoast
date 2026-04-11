const fs = require('fs');
const path = require('path');
function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            if (!file.includes('node_modules') && !file.includes('.next') && !file.includes('.git')) {
                results = results.concat(walk(file));
            }
        } else {
            results.push(file);
        }
    });
    return results;
}
const files = walk('.');
let found = false;
files.forEach(f => {
    try {
        const content = fs.readFileSync(f, 'utf8');
        const lines = content.split('\n');
        lines.forEach((line, i) => {
            if (line.match(/(?<![a-zA-Z_])commission_rate(?![a-zA-Z_])/)) {
                console.log(`MATCH in ${f}:${i+1} -> ${line.trim()}`);
                found = true;
            }
        });
    } catch(e) {}
});
if(!found) console.log("NO EXACT MATCHES FOUND");
