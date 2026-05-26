import * as fs from 'fs';
import * as path from 'path';

const csvPath = '/Users/alexsiegel/Downloads/4298979_call_log_table_20260522165830.csv';

function parseCsvLine(line: string): string[] {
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
}

function run() {
    console.log("=== INBOUND CALL REPORT DIAGNOSIS ===");
    if (!fs.existsSync(csvPath)) {
        console.error("CSV file not found at:", csvPath);
        return;
    }

    const content = fs.readFileSync(csvPath, 'utf8');
    const lines = content.split('\n').filter(l => l.trim().length > 0);
    const headers = parseCsvLine(lines[0]);
    console.log("Headers detected:", headers);

    const rows = lines.slice(1).map(l => {
        const parts = parseCsvLine(l);
        const obj: any = {};
        headers.forEach((h, i) => {
            obj[h] = parts[i];
        });
        return obj;
    });

    console.log(`\nTotal raw rows (call legs): ${rows.length}`);

    // Call types
    const callTypes = new Map<string, number>();
    rows.forEach(r => {
        callTypes.set(r['Call Type'], (callTypes.get(r['Call Type']) || 0) + 1);
    });
    console.log("Call types distribution:", Object.fromEntries(callTypes));

    // Internal vs External
    const internalDist = new Map<string, number>();
    rows.forEach(r => {
        internalDist.set(r['Internal'], (internalDist.get(r['Internal']) || 0) + 1);
    });
    console.log("Internal calls distribution:", Object.fromEntries(internalDist));

    // Name counts
    const names = new Map<string, number>();
    rows.forEach(r => {
        names.set(r['Name'], (names.get(r['Name']) || 0) + 1);
    });
    console.log("\nTop Names in Log (showing up to 20):");
    const sortedNames = Array.from(names.entries()).sort((a, b) => b[1] - a[1]).slice(0, 20);
    sortedNames.forEach(([name, count]) => {
        console.log(`- "${name}": ${count}`);
    });

    // Answered counts
    const answeredDist = new Map<string, number>();
    rows.forEach(r => {
        answeredDist.set(r['Answered'], (answeredDist.get(r['Answered']) || 0) + 1);
    });
    console.log("\nAnswered distribution:", Object.fromEntries(answeredDist));

    // Time ranges
    const times = rows.map(r => new Date(r['Time']).getTime()).filter(t => !isNaN(t));
    const minTime = new Date(Math.min(...times));
    const maxTime = new Date(Math.max(...times));
    console.log(`\nDate range: ${minTime.toLocaleDateString()} to ${maxTime.toLocaleDateString()}`);
    console.log(`Time range: ${minTime.toLocaleTimeString()} to ${maxTime.toLocaleTimeString()}`);

    // Count anchors (Call flow rows)
    const callFlowRows = rows.filter(r => r['Name']?.startsWith('Call flow'));
    console.log(`\nReconstruction anchors (Call flow rows): ${callFlowRows.length}`);
    const callFlowNames = new Map<string, number>();
    callFlowRows.forEach(r => {
        callFlowNames.set(r['Name'], (callFlowNames.get(r['Name']) || 0) + 1);
    });
    console.log("Call flow names distribution:");
    Array.from(callFlowNames.entries()).forEach(([name, count]) => {
        console.log(`- "${name}": ${count}`);
    });
}

run();
