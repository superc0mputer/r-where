/**
 * Captures the game's own map and result screen for the promo video
 * (scripts/make-promo.py), from the local preview, in light mode.
 *
 * Run with the preview up (make preview), then:
 *   ./node_modules/.bin/tsx scripts/capture-promo.ts
 *
 * Writes docs/media/promo/capture/{map.png,map-pinned.png,map.json,result.png}.
 * The map is cropped to the map area only, so the preview's sample clue card
 * never appears. The result screen shows communities and scores, no clue text.
 * Drives a headless Google Chrome over the DevTools protocol; installs nothing.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DayResponse, GuessResponse } from '../src/shared/api';
import { findSub } from '../src/shared/atlas';
import { MAP_H, MAP_W } from '../src/shared/constants';
import { SAMPLE_CLUES } from '../src/shared/fixtures/sample-clues';

const BASE = process.env.PREVIEW_URL ?? 'http://localhost:5174';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'docs/media/promo/capture';
const PORT = 9333;
const RUN = Date.now().toString(36);
const PLAYER = `promo-${RUN}`;

const api = async <T>(user: string, path: string, body?: object): Promise<T> => {
  const res = await fetch(BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-rwhere-user': user, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
};

/** The answer for a sample round, from the sample list (preview only). */
const truthOf = (title: string) => {
  const clue = SAMPLE_CLUES.find((c) => c.title === title);
  const sub = clue && findSub(clue.sub);
  if (!sub) throw new Error(`no sample answer for "${title}"`);
  return sub;
};

const inside = (x: number, y: number) => ({
  x: Math.min(MAP_W - 10, Math.max(10, x)),
  y: Math.min(MAP_H - 10, Math.max(10, y)),
});

/** A few other preview players, so the result card has a rank among players. */
const seed = async () => {
  const offsets: Array<[number, number]> = [[4, 3], [45, -30], [2, -4], [70, 50], [-20, 14]];
  const me = await api<DayResponse>(PLAYER, '/api/day');
  for (const r of me.rounds) {
    const t = truthOf(r.title);
    const [dx, dy] = offsets[r.round % offsets.length] ?? [0, 0];
    await api<GuessResponse>(PLAYER, '/api/guess', { dayId: me.dayId, round: r.round, ...inside(t.x + dx, t.y + dy) });
  }
  for (let p = 0; p < 11; p++) {
    const user = `promo-${RUN}-crowd${p}`;
    const day = await api<DayResponse>(user, '/api/day');
    for (const r of day.rounds) {
      const t = truthOf(r.title);
      const k = 20 + ((p * 37 + r.round * 53) % 160);
      await api<GuessResponse>(user, '/api/guess', {
        dayId: day.dayId, round: r.round,
        ...inside(t.x + k * Math.cos(p + r.round), t.y + k * Math.sin(p * 2 + r.round)),
      });
    }
  }
};

type Cdp = { send: <T = unknown>(method: string, params?: object) => Promise<T>; close: () => void };

const connect = async (): Promise<Cdp> => {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t: { type: string }) => t.type === 'page');
      if (page) {
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
        let id = 0;
        // Each reply is handed back as raw JSON, parsed by the caller into the type it expects.
        const waiting = new Map<number, (raw: string) => void>();
        ws.onmessage = (e) => {
          const raw = String(e.data);
          const m: { id?: number; error?: unknown } = JSON.parse(raw);
          const done = m.id === undefined ? undefined : waiting.get(m.id);
          if (m.id !== undefined && done) {
            if (m.error) console.error(m.error);
            done(raw);
            waiting.delete(m.id);
          }
        };
        return {
          send: <T,>(method: string, params: object = {}) => new Promise<T>((ok) => {
            waiting.set(++id, (raw) => ok(JSON.parse(raw).result));
            ws.send(JSON.stringify({ id, method, params }));
          }),
          close: () => ws.close(),
        };
      }
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Chrome did not start');
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const main = async () => {
  mkdirSync(OUT, { recursive: true });
  await seed();
  const profile = mkdtempSync(join(tmpdir(), 'promo-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  try {
    const cdp = await connect();
    const evaluate = async <T>(expr: string): Promise<T> =>
      (await cdp.send<{ result: { value: T } }>('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;
    const shot = async (file: string, clip?: { x: number; y: number; width: number; height: number }) => {
      const r = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
      writeFileSync(join(OUT, file), Buffer.from(r.data, 'base64'));
    };
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

    // The map: a fresh player, round 1, cropped to the map area. Wide enough for continent and r/ names.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 760, height: 620, deviceScaleFactor: 2, mobile: false });
    await cdp.send('Page.navigate', { url: `${BASE}/game.html?u=promo-${RUN}-map` });
    await wait(2500);
    await evaluate(`document.querySelector('.help')?.style.setProperty('visibility','hidden')`);
    const box = await evaluate<{ x: number; y: number; width: number; height: number }>(
      `(() => { const r = document.querySelector('.map-wrap').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
    await shot('map.png', box);
    // Where the pin goes (an empty spot in a country near the middle) and what one pin looks like there.
    const px = box.x + box.width * 0.55, py = box.y + box.height * 0.6;
    for (const type of ['mousePressed', 'mouseReleased']) {
      await cdp.send('Input.dispatchMouseEvent', { type, x: px, y: py, button: 'left', clickCount: 1 });
    }
    await wait(1200);
    await shot('map-pinned.png', box);
    const scale = await evaluate<number>(`(() => { const s = document.querySelector('.pin-you .pin-ball'); const svg = s?.ownerSVGElement; if (!s || !svg) return 0; return s.getBoundingClientRect().width / (2 * s.r.baseVal.value); })()`);
    writeFileSync(join(OUT, 'map.json'), JSON.stringify({ width: box.width, height: box.height, pin: { x: px - box.x, y: py - box.y }, pxPerUnit: scale }, null, 2));

    // The result screen, phone sized.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 760, deviceScaleFactor: 2, mobile: true });
    await cdp.send('Page.navigate', { url: `${BASE}/game.html?u=${PLAYER}` });
    await wait(2500);
    const h = await evaluate<number>(`document.documentElement.scrollHeight`);
    if (h > 760) await cdp.send('Emulation.setDeviceMetricsOverride', { width: 400, height: h, deviceScaleFactor: 2, mobile: true });
    await wait(600);
    // Crop the empty sky under the last line.
    const bottom = await evaluate<number>(`Math.max(...[...document.querySelector('.screen.result').children].map((e) => e.getBoundingClientRect().bottom))`);
    await shot('result.png', { x: 0, y: 0, width: 400, height: Math.ceil(bottom + 28) });
    cdp.close();
  } finally {
    chrome.kill();
    await new Promise((r) => chrome.once('exit', r));
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
  console.log(`captured into ${OUT}`);
};

void main();
