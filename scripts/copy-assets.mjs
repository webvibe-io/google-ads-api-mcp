import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const src = 'src/generated/schema.json';
const dest = 'dist/src/generated/schema.json';
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log(`copied ${src} -> ${dest}`);
