const fs = require('fs');
const glob = require('glob');

const routes = glob.sync('app/api/admin/ops/**/*.ts');

for (const route of routes) {
    let content = fs.readFileSync(route, 'utf8');
    if (content.includes('e.statusCode')) {
        content = content.replace(/e\.statusCode/g, 'e.status');
        fs.writeFileSync(route, content);
        console.log('Fixed ' + route);
    }
}
