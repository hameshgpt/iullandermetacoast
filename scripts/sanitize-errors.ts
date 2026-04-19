import fs from 'fs';
import path from 'path';
import { globSync } from 'glob'; // using vanilla fs if glob not present, but let's just write a recursive readdir

const walkSync = (dir: string, filelist: string[] = []) => {
  fs.readdirSync(dir).forEach(file => {
    const dirFile = path.join(dir, file);
    if (fs.statSync(dirFile).isDirectory()) {
      filelist = walkSync(dirFile, filelist);
    } else if (dirFile.endsWith('.ts')) {
      filelist.push(dirFile);
    }
  });
  return filelist;
};

const files = walkSync('app/api');
let count = 0;
files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    const original = content;
    
    // Replace: { message: e.message } -> { message: e.code ? e.message : 'An unexpected server error occurred' }
    // We already have some e.code ? e.message. Let's just do a blanket replacement of exactly:
    // message: e.message -> message: e.code ? e.message : 'An unexpected server error occurred'
    // message: error.message -> message: error.code ? error.message : 'An unexpected server error occurred'
    
    // Be careful not to replace console.error
    content = content.replace(/(?<!console\.error\([^)]*)message:\s*(e|error)\.message\s*(}|$|,)/g, "message: $1.code ? $1.message : 'An unexpected server error occurred'$2");
    
    if (content !== original) {
        fs.writeFileSync(file, content);
        count++;
        console.log("Sanitized:", file);
    }
});
console.log("Total files sanitized:", count);
