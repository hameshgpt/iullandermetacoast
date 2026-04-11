const fs = require('fs');
const path = require('path');

const filesToUpdate = [
    'app/about/page.tsx',
    'app/services/page.tsx',
    'app/careers/page.tsx'
];

for (const file of filesToUpdate) {
    const filePath = path.join('/Users/alexsiegel/IULLANDER1', file);
    if (!fs.existsSync(filePath)) continue;
    
    let content = fs.readFileSync(filePath, 'utf-8');

    // Generic fixes for mobile padding being too large
    content = content.replace(/className="py-32 sm:py-48/g, 'className="py-20 sm:py-32 lg:py-48');
    content = content.replace(/className="py-24 sm:py-32/g, 'className="py-16 sm:py-24 lg:py-32');
    content = content.replace(/className="py-32 sm:py-20 md:py-40/g, 'className="py-20 sm:py-32 md:py-40');
    content = content.replace(/className="py-32 sm:py-40/g, 'className="py-20 sm:py-32 lg:py-40');
    content = content.replace(/className="mb-32 text-center"/g, 'className="mb-16 md:mb-32 text-center"');
    content = content.replace(/className="mb-20 text-center"/g, 'className="mb-12 md:mb-20 text-center"');
    content = content.replace(/rounded-\[3rem\]/g, 'rounded-[2rem] md:rounded-[3rem]');
    content = content.replace(/rounded-\[2.5rem\]/g, 'rounded-[1.5rem] md:rounded-[2.5rem]');

    fs.writeFileSync(filePath, content);
}
console.log("Fixed paddings");
