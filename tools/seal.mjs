// Writes the version and the sum of all files into sw.js. To be run after every change, once the
// version in shared/version.js is a new one; see README.md.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { VERSION } from '../shared/version.js';

const root = new URL('../', import.meta.url);
const worker = new URL('sw.js', root);

export const FILES = [...readFileSync(worker, 'utf8').match(/const FILES = \[(.*?)\]/s)[1].matchAll(/'(.*?)'/g)].map(([, file]) => file);

// sw.js as it should be, with its files read as a server would give them
export function sealed() {
  const sum = createHash('sha256');
  for (const file of FILES.filter((name) => !name.includes('jigsaw/pictures/'))) {
    sum.update(readFileSync(new URL(file.replace(/(^\.|)\/$/, '$&index.html'), root)));
  }
  return readFileSync(worker, 'utf8')
    .replace(/(const VERSION = ').*(';)/, `$1${VERSION}$2`)
    .replace(/(const SUM = ').*(';)/, `$1${sum.digest('hex')}$2`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(worker, sealed());
