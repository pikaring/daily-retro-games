// お題を2つ引く。 node tools/pick-tags.mjs
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
const tags = readFileSync(new URL('./tags.txt', import.meta.url), 'utf8').split('\n').map(t => t.trim()).filter(Boolean);
for (let i = 0; i < 2; i++) console.log(tags.splice(randomInt(tags.length), 1)[0]);
