import * as fs from 'fs';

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
    const content = fs.readFileSync(csvPath, 'utf8');
    const lines = content.split('\n').filter(l => l.trim().length > 0);
    const headers = parseCsvLine(lines[0]);
    const rows = lines.slice(1).map(l => {
        const parts = parseCsvLine(l);
        const obj: any = {};
        headers.forEach((h, i) => {
            obj[h] = parts[i];
        });
        return obj;
    });

    // Let's find some phone numbers that appear multiple times
    const phoneCounts = new Map<string, number>();
    rows.forEach(r => {
        const from = r['From'];
        phoneCounts.set(from, (phoneCounts.get(from) || 0) + 1);
    });

    const activePhones = Array.from(phoneCounts.entries()).filter(([p, c]) => c > 2).slice(0, 5);
    console.log("Top active phone numbers:");
    activePhones.forEach(([phone, count]) => {
        console.log(`\nPhone: ${phone} (Count: ${count})`);
        const phoneRows = rows.filter(r => r['From'] === phone);
        phoneRows.forEach(r => {
            console.log(`- Time: "${r['Time']}", Duration: ${r['Duration']}, Name: "${r['Name']}", Answered: "${r['Answered']}", To: "${r['To']}", Internal: "${r['Internal']}", External: "${r['External']}"`);
        });
    });
}

run();
