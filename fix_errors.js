const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
            results.push(file);
        }
    });
    return results;
}

const files = walk('./app/api');
let modifiedCount = 0;

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    
    // Look for error: { ..., message: e.message, ... } or error: { message: e.message } inside NextResponse.json
    // Regex safely replaces the exact assignment property
    const regex = /(message:\s*)(e\.message|error\.message)([\s,}])/g;
    
    if (regex.test(content)) {
        // We only want to replace it inside the NextResponse.json blocks. 
        // A simple way is to replace e.message with (e.code ? e.message : 'An unexpected error occurred')
        // Or if it's error.message, (error.code ? error.message : 'An unexpected error occurred')
        content = content.replace(regex, (match, p1, p2, p3) => {
            return p1 + `(${p2.split('.')[0]}.code ? ${p2} : 'An unexpected server error occurred')` + p3;
        });
        
        fs.writeFileSync(file, content, 'utf8');
        modifiedCount++;
    }
});

console.log(`Modified ${modifiedCount} files.`);
