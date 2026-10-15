const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
let failures = 0;
function scan(file) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (ts.isCallExpression(node) && /\bdb\s*\.\s*prepare\s*\(/.test(node.getText(source)) &&
        ts.isPropertyAccessExpression(node.expression) && ['get', 'all', 'run'].includes(node.expression.name.text)) {
      let parent = node.parent;
      while (ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent) || ts.isNonNullExpression(parent)) parent = parent.parent;
      if (!ts.isAwaitExpression(parent) && !ts.isReturnStatement(parent)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        console.error(`${file}:${line + 1}: PostgreSQL query needs await`);
        failures++;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.tsx?$/.test(file)) scan(file);
  }
}
walk('src');
if (failures) process.exitCode = 1;
else console.log('PASS PostgreSQL awaits in source queries');
