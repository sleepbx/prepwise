// Adds the "waking up" note to a built copy: node cloudflare/prepare.mjs <dist folder> <address that wakes the server>
// It changes the built files only, so the pages on Vercel stay exactly as they are.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dist, server] = process.argv.slice(2);
if (!/^https:\/\/[a-z0-9./-]+$/.test(server || '')) throw new Error('Give the address that wakes the server');
const file = join(dist, 'index.html');
const html = readFileSync(file, 'utf8');
if (!html.includes('</body>')) throw new Error(`${file} has no </body>`);
if (!html.includes('/wake.js')) writeFileSync(file, html.replace('</body>', `<script src="/wake.js" data-server="${server}" defer></script></body>`));
copyFileSync(new URL('./wake.js', import.meta.url), join(dist, 'wake.js'));
console.log(`Prepared ${file}`);
