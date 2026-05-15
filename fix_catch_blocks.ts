import * as fs from 'fs';
import * as path from 'path';

const directories = [
    '/Users/alexsiegel/mcfcompanysite/app/api/admin/analytics',
    '/Users/alexsiegel/mcfcompanysite/app/api/agency/analytics'
];

function updateCatchBlock(dirPath: string) {
    const files = fs.readdirSync(dirPath);
    for (const file of files) {
        const fullPath = path.join(dirPath, file, 'route.ts');
        if (fs.existsSync(fullPath)) {
            let content = fs.readFileSync(fullPath, 'utf8');
            content = content.replace(
                /return NextResponse\.json\(\{ ok: false, error: \{ message: error\.message \} \}, \{ status: 500 \}\);/g,
                'return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });'
            );
            fs.writeFileSync(fullPath, content);
        }
    }
}

directories.forEach(updateCatchBlock);
console.log('Fixed catch blocks in analytics API routes.');
