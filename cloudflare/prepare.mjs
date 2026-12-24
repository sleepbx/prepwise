// Adds the "waking up" note to a built copy: node cloudflare/prepare.mjs <dist folder>
// It changes the built files only, so the pages on Vercel stay exactly as they are.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2];
const file = join(dist, 'index.html');
const html = readFileSync(file, 'utf8');
if (!html.includes('</body>')) throw new Error(`${file} has no </body>`);
if (!html.includes('/wake.js')) writeFileSync(file, html.replace('</body>', '<script src="/wake.js" defer></script></body>'));
copyFileSync(new URL('./wake.js', import.meta.url), join(dist, 'wake.js'));
console.log(`Prepared ${file}`);
