import type { ApiError, HealthResponse } from '@app/shared';
import { sql } from 'drizzle-orm';
import express, { type Express } from 'express';
import type { Database } from './db/client.ts';
import { errorHandler } from './errors.ts';

interface AppOptions {
  db: Database;
  staticDir?: string;
}

export function createApp({ db, staticDir }: AppOptions): Express {
  const app = express();
  app.disable('x-powered-by');

  const api = express.Router();
  api.use(express.json());

  api.get('/health', async (_req, res) => {
    let body: HealthResponse;
    try {
      await db.execute(sql`select 1`);
      body = { status: 'ok', database: 'up' };
    } catch {
      body = { status: 'error', database: 'down' };
    }
    res.status(body.status === 'ok' ? 200 : 503).json(body);
  });

  api.use((_req, res) => {
    const body: ApiError = { error: 'Not found' };
    res.status(404).json(body);
  });

  app.use('/api', api);

  if (staticDir) {
    app.use(express.static(staticDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile('index.html', { root: staticDir });
    });
  }

  app.use(errorHandler);

  return app;
}
