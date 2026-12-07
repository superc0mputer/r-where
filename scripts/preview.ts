/**
 * Local preview of the webview + API without Devvit: memory store, fake clues.
 * `npm run preview` then open http://localhost:5174 (or PORT). Player name from
 * ?u= in the page URL (sent as header x-rwhere-user), default "preview-player".
 */
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApi } from '../src/server/app';
import { createGame } from '../src/server/game';
import { memoryStore } from '../src/server/store/memory';
import { parseMode, sourcesFor } from '../src/server/sources';

const mode = parseMode(process.env.CLUE_MODE);
const game = createGame(memoryStore(), sourcesFor(mode));
const app = new Hono();

app.route(
  '/api',
  createApi({
    game: async () => game,
    username: async (c) =>
      c.req.header('x-rwhere-user') ??
      new URL(c.req.header('referer') ?? 'http://x').searchParams.get('u') ??
      'preview-player',
    // No Reddit here: print the comment instead of posting it (ADR 0006).
    postComment: async (text) => {
      console.log(`[preview] would comment:\n${text}`);
      return `preview-${Date.now()}`;
    },
  }),
);
app.get('/', (c) => c.redirect('/game.html'));
app.use('/*', serveStatic({ root: './dist/client' }));

const port = Number(process.env.PORT ?? 5174);
serve({ fetch: app.fetch, port }, () =>
  console.log(`r/wheredaily preview (${mode}) on http://localhost:${port}`),
);
