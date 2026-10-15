const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const files = [];
function collect(entry) {
  if (entry === 'public/uploads') return;
  const stat = fs.lstatSync(entry);
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(entry).sort()) collect(path.join(entry, name));
  } else if (stat.isFile()) {
    files.push(entry);
  }
}
for (const entry of ['src', 'public', 'scripts', 'package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json', 'eslint.config.mjs']) collect(entry);
const hash = crypto.createHash('sha256');
for (const file of files.sort()) {
  hash.update(file + '\0');
  hash.update(crypto.createHash('sha256').update(fs.readFileSync(file)).digest());
}
console.log(JSON.stringify({ files: files.length, sha256: hash.digest('hex') }));
