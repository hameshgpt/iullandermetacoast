const fs = require('fs');

function fixTZSyntax(filepath) {
    if(!fs.existsSync(filepath)) return;
    let content = fs.readFileSync(filepath, 'utf8');
    // Remove the extra opening parenthesis I accidentally added
    content = content.replace(/\(\(NOW\(\) AT TIME ZONE 'America\/New_York'\)::date - INTERVAL/g, "(NOW() AT TIME ZONE 'America/New_York')::date - INTERVAL");
    fs.writeFileSync(filepath, content);
    console.log('Fixed syntax in', filepath);
}

fixTZSyntax('lib/services/persistency.service.ts');
fixTZSyntax('scratch_verify_phase28.ts');
