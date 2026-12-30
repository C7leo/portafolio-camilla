import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0');
const privateFiles = tracked.filter(file => /(?:^|\/)\.env(?:\.|$)|(?:^|\/)\.vercel\//.test(file));
assert.deepEqual(privateFiles, [], 'Private environment files must stay outside Git.');

const assets = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter(file => file.isFile() && /\.(?:js|css|html|map|json)$/i.test(file.name));
assert(assets.some(file => file.name === 'index.html'), 'Build the portfolio before scanning the public bundle.');
for (const asset of assets) {
  const text = await readFile(join(asset.parentPath, asset.name), 'utf8');
  assert(!/process\.env\.[A-Z_]+|import\.meta\.env\.[A-Z_]+/.test(text), 'Unresolved environment variable in ' + asset.name);
}
console.log(`Public bundle verified: ${assets.length} files. Git contains no private environment files.`);
