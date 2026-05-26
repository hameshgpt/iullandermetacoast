import * as fs from 'fs';
import Papa from 'papaparse';

const callsText = fs.readFileSync('/Users/alexsiegel/Downloads/4298979_call_log_table_20260524092608.csv', 'utf8');
const rawLegs = Papa.parse(callsText, {header:true, skipEmptyLines: true}).data as any[];

console.log('Sample row:', rawLegs[0]);
