// Chromium from Nix on the real graphics chip, and a server for the built site.
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
export const URL_ = process.env.SITE || 'http://localhost:4199/';
export const launch = () => chromium.launch({ executablePath: process.env.CHROME || fs.realpathSync('_tools/chromium/bin/chromium'), args: [...(process.env.SOFT ? [] : ['--use-angle=gl-egl']), '--ignore-gpu-blocklist', '--hide-scrollbars', ...(process.env.SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])] });
export async function serve() {
  const up = () => fetch(URL_).then((r) => r.text()).then((t) => t.includes('KoduWeb'), () => false); if (await up()) return () => {};
  const c = spawn('node_modules/.bin/vite', ['preview', '--port', '4199', '--strictPort'], { stdio: 'ignore', detached: true }); for (let i = 0; i < 100 && !(await up()); i++) await new Promise((r) => setTimeout(r, 100)); return () => { try { process.kill(-c.pid); } catch { /* gone */ } };
}
export const drawn = (p) => p.waitForSelector('.drawn', { state: 'attached', timeout: 25000 });
export const jump = (p, y) => p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
