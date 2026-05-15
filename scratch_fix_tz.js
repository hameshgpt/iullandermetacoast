const fs = require('fs');

function fixTZ(filepath) {
    if(!fs.existsSync(filepath)) return;
    let content = fs.readFileSync(filepath, 'utf8');
    // Replace CURRENT_DATE with (NOW() AT TIME ZONE 'America/New_York')::date
    // But don't double replace
    content = content.replace(/CURRENT_DATE/g, "(NOW() AT TIME ZONE 'America/New_York')::date");
    content = content.replace(/\(NOW\(\) AT TIME ZONE 'America\/New_York'\)::date - INTERVAL/g, "((NOW() AT TIME ZONE 'America/New_York')::date - INTERVAL"); // adjust precedence if needed, actually it's fine
    fs.writeFileSync(filepath, content);
    console.log('Fixed TZ in', filepath);
}

fixTZ('lib/services/persistency.service.ts');
fixTZ('scratch_verify_phase28.ts');
