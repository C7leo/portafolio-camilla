import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

const root = resolve('.');
const graph = new Map(
  ['src', 'api'].flatMap(directory => readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter(file => file.isFile() && /\.[jt]s$/.test(file.name))
    .map(file => [resolve(join(file.parentPath, file.name)), []])),
);
const name = file => relative(root, file).replaceAll('\\', '/');

for (const [file, dependencies] of graph) {
  const code = readFileSync(file, 'utf8');
  const imports = new Set([
    ...ts.preProcessFile(code, true, true).importedFiles.map(entry => entry.fileName),
    ...Array.from(code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g), match => match[1]),
  ]);
  for (const specifier of imports) {
    const pureLayer = /\/domain\/|^src\/book\/application\//.test(name(file));
    if (pureLayer) assert(specifier.startsWith('.') && !specifier.endsWith('.css'), `${name(file)} imports ${specifier}`);
    if (!specifier.startsWith('.') || specifier.endsWith('.css')) continue;
    const path = resolve(dirname(file), specifier);
    const target = [path, `${path}.ts`, `${path}.js`].find(candidate => graph.has(candidate));
    assert(target, `${name(file)} has an unresolved module: ${specifier}`);
    if (pureLayer) assert(name(target).includes('/domain/'), `${name(file)} imports ${name(target)}`);
    dependencies.push(target);
  }
}

test('internal dependencies follow the application, feature, book and scene boundaries without cycles', () => {
  const allowed = {
    app: ['app', 'features', 'book', 'scene', 'shared'],
    features: ['features', 'shared'],
    book: ['book', 'shared'],
    scene: ['scene', 'book', 'shared'],
    shared: ['shared'],
  };
  const visited = new Set();
  const active = new Set();
  function visit(file) {
    assert(!active.has(file), `Circular import: ${[...active, file].map(name).join(' → ')}`);
    if (visited.has(file)) return;
    active.add(file);
    const [rootDirectory, area, feature] = name(file).split('/');
    for (const dependency of graph.get(file)) {
      const target = name(dependency);
      const [, targetArea, targetFeature] = target.split('/');
      if (rootDirectory === 'api') {
        assert(/^src\/features\/contact\/(domain|infrastructure\/server)\//.test(target), target);
      } else {
        assert(allowed[area]?.includes(targetArea), `${name(file)} imports ${target}`);
        if (area === 'features' && targetArea === 'features') assert.equal(targetFeature, feature);
      }
      visit(dependency);
    }
    active.delete(file);
    visited.add(file);
  }
  for (const file of graph.keys()) visit(file);
});

test('the browser entry cannot reach Contact server modules or the Vercel handler', () => {
  const queue = [resolve('src/app/startBook.js')];
  const visited = new Set();
  while (queue.length) {
    const file = queue.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    assert(!/^(api\/|src\/features\/contact\/infrastructure\/server\/)/.test(name(file)), name(file));
    queue.push(...graph.get(file));
  }
  assert(visited.size > 1);
});
