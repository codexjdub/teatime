// Renews idioms/others.js: the real idioms that can be written with the characters of
// idioms/list.js. README.md, "Adding idioms", tells how to run this.

import { readFileSync, writeFileSync } from 'node:fs';
import { Converter } from 'opencc-js';
import { IDIOMS } from '../idioms/list.js';

const [, , dictionary] = process.argv;
// Some characters are written in more than one way, so take the forms of Hong Kong and Taiwan.
const converters = ['hk', 'tw'].map((to) => Converter({ from: 'cn', to }));
const MISSING = ['一心二用', '天高氣爽']; // real, but not in the dictionary
const characters = new Set(Object.keys(IDIOMS).join(''));
const words = JSON.parse(readFileSync(dictionary, 'utf8')).flatMap(({ word }) => converters.map((convert) => convert(word)));
const others = [...new Set([...words, ...MISSING])].filter((word) => /^[\u4e00-\u9fff]{4}$/.test(word)
  && !IDIOMS[word] && [...word].every((character) => characters.has(character)));

const file = new URL('../idioms/others.js', import.meta.url);
const [notice] = readFileSync(file, 'utf8').split('export default');
const lines = others.join('').match(/.{1,80}/g).join('\n');
writeFileSync(file, `${notice}export default \`\n${lines}\n\`.match(/\\S{4}/g);\n`);
console.log(`${others.length} other idioms`);
