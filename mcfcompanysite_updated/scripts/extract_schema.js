const fs = require('fs');

const file = fs.readFileSync('production_backup_ep_orange_butterfly_2026_03_23.sql', 'utf8');

const lines = file.split('\n');
let schemaLines = [];
let inCopy = false;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.startsWith('COPY ')) {
        inCopy = true;
        continue;
    }
    
    if (inCopy) {
        if (line === '\\.') {
            inCopy = false;
        }
        continue;
    }
    
    // Skip pg_dump comments and SET statements
    if (line.startsWith('--') || line.startsWith('SET ') || line.startsWith('SELECT pg_catalog')) {
        continue;
    }
    
    // Ignore owner setting statements
    if (line.startsWith('ALTER TABLE') && line.includes(' OWNER TO ')) {
        continue;
    }
    if (line.startsWith('ALTER SEQUENCE') && line.includes(' OWNER TO ')) {
        continue;
    }

    schemaLines.push(line);
}

// Clean up redundant blank lines
const finalSchema = schemaLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

fs.writeFileSync('migrations/001_initial_schema.sql', '-- Meta Coast Financial CRM: Production Canonical Schema Baseline\n\n' + finalSchema);
fs.writeFileSync('db/schema.sql', '-- Meta Coast Financial CRM: Production Canonical Schema Baseline\n-- See migrations/001_initial_schema.sql for the original master file.\n\n' + finalSchema);

console.log('Successfully extracted full production schema to canonical files, ignoring data.');
