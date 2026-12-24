// npm run art: opens bake.html in headless Chromium and writes what it draws.
// Set CHROME to the browser binary if it is not found.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const chrome = process.env.CHROME || ['/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!chrome) throw new Error('No Chromium found. Set CHROME=/path/to/chrome');

let finish;
const done = new Promise(r => { finish = r; });
const server = await createServer({
    root, logLevel: 'warn', server: { host: '127.0.0.1', port: 5190, watch: null, hmr: false },
    plugins: [{
        name: 'save', configureServer(s) {
            s.middlewares.use((req, res, next) => {
                const url = new URL(req.url, 'http://x');
                if (url.pathname === '/__done') { res.end(); finish(url.searchParams.get('error')); return; }
                if (url.pathname !== '/__save' || req.method !== 'POST') return next();
                const file = resolve(root, url.searchParams.get('path')), parts = [];
                if (!['src/img', 'public'].some(d => file.startsWith(join(root, d) + sep))) { res.statusCode = 400; return res.end(); }
                req.on('data', d => parts.push(d)).on('end', () => {
                    const b = Buffer.concat(parts); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, b);
                    console.log(`${(b.length / 1024).toFixed(1).padStart(7)} KB  ${url.searchParams.get('path')}`); res.end();
                });
            });
        },
    }],
});
await server.listen();
const profile = mkdtempSync(join(tmpdir(), 'bake-'));
const browser = spawn(chrome, ['--headless=new', '--enable-unsafe-swiftshader', '--no-first-run', `--user-data-dir=${profile}`, `${server.resolvedUrls.local[0]}art/bake.html`], { stdio: 'ignore' });
const timer = setTimeout(() => finish('timed out'), 180000);
const error = await done;
clearTimeout(timer);
await new Promise(r => { browser.once('exit', r); browser.kill(); });
await server.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (error) { console.error(error); process.exit(1); }
