const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
    fs.readdirSync(dir).forEach(f => {
        let dirPath = path.join(dir, f);
        if (dirPath.includes('node_modules') || dirPath.includes('.next')) return;
        let isDirectory = fs.statSync(dirPath).isDirectory();
        isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
    });
}

const targetPattern = /className="([^"]*(?:bg-brand-navy|bg-slate-900)[^"]*transition-colors[^"]*)"/g;

walkDir('./app', function(filePath) {
    if (filePath.endsWith('.tsx')) {
        let content = fs.readFileSync(filePath, 'utf8');
        let newContent = content.replace(targetPattern, (match, classNames) => {
            // Only add if not already there
            if (!classNames.includes('active:scale-[0.98]')) {
                return `className="${classNames} transform duration-200 hover:shadow-md active:scale-[0.98]"`;
            }
            return match;
        });
        if (content !== newContent) {
            fs.writeFileSync(filePath, newContent, 'utf8');
            console.log(`Updated buttons in ${filePath}`);
        }
    }
});

walkDir('./components', function(filePath) {
    if (filePath.endsWith('.tsx')) {
        let content = fs.readFileSync(filePath, 'utf8');
        let newContent = content.replace(targetPattern, (match, classNames) => {
            if (!classNames.includes('active:scale-[0.98]')) {
                return `className="${classNames} transform duration-200 hover:shadow-md active:scale-[0.98]"`;
            }
            return match;
        });
        if (content !== newContent) {
            fs.writeFileSync(filePath, newContent, 'utf8');
            console.log(`Updated buttons in ${filePath}`);
        }
    }
});
