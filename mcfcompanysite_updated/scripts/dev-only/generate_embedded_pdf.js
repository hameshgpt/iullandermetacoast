const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const artifactDir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89';
const mdPath = path.join(artifactDir, 'FINAL_SYSTEM_PROOF_REPORT.md');
const outMdPath = path.join(artifactDir, 'EMBEDDED_PROOF.md');
const desktopPdf = '/Users/alexsiegel/Desktop/FINAL_SYSTEM_PROOF_REPORT.pdf';

let md = fs.readFileSync(mdPath, 'utf8');

// Replace all image paths containing png with base64 embedded versions
const imageRegex = /!\[([^\]]*)\]\(([^)]+\.png)\)/g;

md = md.replace(imageRegex, (match, alt, imagePath) => {
    try {
        const ext = path.extname(imagePath).replace('.', '');
        const data = fs.readFileSync(imagePath);
        const base64 = data.toString('base64');
        return `![${alt}](data:image/${ext};base64,${base64})`;
    } catch(e) {
        console.error("Failed to embed image:", imagePath);
        return match;
    }
});

// Write intermediate markdown
fs.writeFileSync(outMdPath, `
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 40px; }
  img { max-width: 100%; border: 1px solid #ccc; border-radius: 8px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); margin-top: 10px; margin-bottom: 20px; }
  h1 { color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
  h2, h3 { color: #334155; margin-top: 24px; }
  pre { background: #f8fafc; padding: 12px; border-radius: 6px; border: 1px solid #e2e8f0; overflow-x: auto; font-size: 13px; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
</style>

` + md);

// Run md-to-pdf
console.log('Running md-to-pdf...');
execSync(`npx -y md-to-pdf ${outMdPath}`);
const generatedPdfPath = outMdPath.replace('.md', '.pdf');
execSync(`mv ${generatedPdfPath} ${desktopPdf}`);
console.log('Done! Generated PDF at', desktopPdf);
