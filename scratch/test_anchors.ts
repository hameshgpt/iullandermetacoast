import * as fs from 'fs';

const csvPath = '/Users/alexsiegel/Downloads/4298979_call_log_table_20260522165830.csv';
const csvContent = fs.readFileSync(csvPath, 'utf8');
const lines = csvContent.split('\n').filter(l => l.trim().length > 0);
const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));

const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
};

const rawLegs = lines.slice(1).map(l => {
    const parts = parseCsvLine(l);
    const obj: any = {};
    headers.forEach((h, i) => {
        obj[h] = parts[i]?.replace(/^"|"$/g, '') || '';
    });
    return obj;
});

const anchors = rawLegs.filter(leg => {
    const name = leg['Name'] || '';
    const internal = leg['Internal'] || '';
    const direction = leg['Direction'] || '';
    const callType = leg['Call Type'] || '';

    const isCallFlow = name.toLowerCase().startsWith('call flow');
    const isExternal = internal.toLowerCase() === 'no';
    const isInbound = direction.toLowerCase() === 'inbound' || direction.toLowerCase() === 'terminating' || callType.toLowerCase().includes('inbound');

    return isCallFlow && isExternal && isInbound;
});

console.log(`Total parsed legs: ${rawLegs.length}`);
console.log(`Matched call-flow anchors: ${anchors.length}`);
