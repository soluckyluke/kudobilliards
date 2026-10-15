const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const files = [
  'src/lib/auth.ts',
  'src/lib/byes.ts',
  'src/app/actions.ts',
  'src/app/actions-match.ts',
  'src/app/admin/actions.ts',
  'src/app/api/request-vip/route.ts',
  'src/app/api/setup-webhook/route.ts',
  'src/app/api/telegram-webhook/route.ts',
  'src/app/api/test-telegram/route.ts',
  'src/app/c/[club_slug]/page.tsx',
  'src/app/tv/[id]/page.tsx',
];

function hasModifier(node, kind) {
  return !!node.modifiers?.some(m => m.kind === kind);
}
function addAsync(node) {
  if (hasModifier(node, ts.SyntaxKind.AsyncKeyword)) return node.modifiers;
  return [ts.factory.createModifier(ts.SyntaxKind.AsyncKeyword), ...(node.modifiers || [])];
}
function isDbPrepareCall(expr) {
  return ts.isCallExpression(expr)
    && ts.isPropertyAccessExpression(expr.expression)
    && expr.expression.name.text === 'prepare'
    && ts.isIdentifier(expr.expression.expression)
    && expr.expression.expression.text === 'db';
}
function isPreparedMethodCall(node) {
  return ts.isCallExpression(node)
    && ts.isPropertyAccessExpression(node.expression)
    && ['get','all','run'].includes(node.expression.name.text)
    && isDbPrepareCall(node.expression.expression);
}
function isDbTransactionCall(node) {
  return ts.isCallExpression(node)
    && ts.isPropertyAccessExpression(node.expression)
    && node.expression.name.text === 'transaction'
    && ts.isIdentifier(node.expression.expression)
    && node.expression.expression.text === 'db';
}
function isOuterTransactionInvoke(node) {
  return ts.isCallExpression(node) && ts.isCallExpression(node.expression) && isDbTransactionCall(node.expression);
}
function parenthesizeAwait(node) {
  const awaited = ts.factory.createAwaitExpression(node);
  return ts.factory.createParenthesizedExpression(awaited);
}

for (const rel of files) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const source = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const asyncNeeded = new Set();
  const stack = [];
  function nearestFunction() { return stack[stack.length - 1]; }
  function markNearest() { const fn = nearestFunction(); if (fn) asyncNeeded.add(fn); }
  function scan(node) {
    const isFn = ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node);
    if (isFn) stack.push(node);
    if (isPreparedMethodCall(node) || isOuterTransactionInvoke(node)) markNearest();
    if (isDbTransactionCall(node)) {
      const cb = node.arguments[0];
      if (cb && (ts.isFunctionExpression(cb) || ts.isArrowFunction(cb))) asyncNeeded.add(cb);
    }
    ts.forEachChild(node, scan);
    if (isFn) stack.pop();
  }
  scan(sf);

  function visitor(ctx) {
    const visit = (node) => {
      if (isPreparedMethodCall(node)) return parenthesizeAwait(node);
      if (isOuterTransactionInvoke(node)) return parenthesizeAwait(ts.visitEachChild(node, visit, ctx));
      if (isDbTransactionCall(node)) {
        const args = [...node.arguments];
        if (args[0] && (ts.isFunctionExpression(args[0]) || ts.isArrowFunction(args[0]))) {
          const cb = args[0];
          const visitedBody = ts.visitNode(cb.body, visit);
          if (ts.isArrowFunction(cb)) {
            args[0] = ts.factory.updateArrowFunction(cb, addAsync(cb), cb.typeParameters, cb.parameters, cb.type, cb.equalsGreaterThanToken, visitedBody);
          } else {
            args[0] = ts.factory.updateFunctionExpression(cb, addAsync(cb), cb.asteriskToken, cb.name, cb.typeParameters, cb.parameters, cb.type, visitedBody);
          }
        }
        return ts.factory.updateCallExpression(node, node.expression, node.typeArguments, args);
      }
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'getMatchInTournament') return parenthesizeAwait(node);
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'transaction') return parenthesizeAwait(node);
      if (asyncNeeded.has(node)) {
        if (ts.isFunctionDeclaration(node)) return ts.factory.updateFunctionDeclaration(node, addAsync(node), node.asteriskToken, node.name, node.typeParameters, node.parameters, node.type, ts.visitNode(node.body, visit));
        if (ts.isFunctionExpression(node)) return ts.factory.updateFunctionExpression(node, addAsync(node), node.asteriskToken, node.name, node.typeParameters, node.parameters, node.type, ts.visitNode(node.body, visit));
        if (ts.isArrowFunction(node)) return ts.factory.updateArrowFunction(node, addAsync(node), node.typeParameters, node.parameters, node.type, node.equalsGreaterThanToken, ts.visitNode(node.body, visit));
        if (ts.isMethodDeclaration(node)) return ts.factory.updateMethodDeclaration(node, addAsync(node), node.asteriskToken, node.name, node.questionToken, node.typeParameters, node.parameters, node.type, ts.visitNode(node.body, visit));
      }
      return ts.visitEachChild(node, visit, ctx);
    };
    return visit;
  }
  const out = ts.transform(sf, [visitor]).transformed[0];
  const printed = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed }).printFile(out);
  fs.writeFileSync(file, printed);
  console.log('transformed', rel);
}
