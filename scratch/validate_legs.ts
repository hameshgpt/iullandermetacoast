import * as fs from 'fs';
import Papa from 'papaparse';

const callsText = fs.readFileSync('/Users/alexsiegel/Downloads/4298979_call_log_table_20260524092608.csv', 'utf8');
const rawLegs = Papa.parse(callsText, {header:true, skipEmptyLines: true}).data as any[];

let invalidCount = 0;
for (const leg of rawLegs) {
    let invalid = false;
    if (!leg.time || isNaN(new Date(leg.time).getTime())) invalid = true;
    if (leg.duration === undefined || isNaN(parseFloat(leg.duration))) invalid = true;
    if (!leg.from) invalid = true;
    if (!leg.to) invalid = true;
    
    if (invalid) invalidCount++;
}

console.log(`Total legs: ${rawLegs.length}, Invalid legs: ${invalidCount}`);
