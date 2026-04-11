const fs = require('fs');
const files = [
    'app/page.tsx',
    'app/get-started/page.tsx',
    'app/get-started/ClientPage.tsx',
    'app/careers/page.tsx',
    'app/services/page.tsx',
    'app/about/page.tsx'
];
console.log("Files size:");
files.forEach(f => {
    try {
        console.log(f, fs.readFileSync('/Users/alexsiegel/IULLANDER1/' + f, 'utf8').length);
    } catch(e) {}
});
