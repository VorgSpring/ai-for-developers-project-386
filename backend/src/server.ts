import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { parseConfig } from './config.ts';
import { createDatabase } from './db/client.ts';
import { runMigrations } from './db/migrations.ts';
import { describeError } from './errors.ts';

const SHUTDOWN_TIMEOUT_MS = 8000;

async function start() {
  const config = parseConfig(process.env);
  const isProduction = config.NODE_ENV === 'production';
  const { db, pool } = createDatabase(config.DATABASE_URL);

  if (isProduction) await runMigrations(db);

  const staticDir = isProduction
    ? fileURLToPath(new URL('../../frontend/dist', import.meta.url))
    : undefined;

  const app = createApp({
    db,
    now: () => new Date(),
    ownerPassword: config.OWNER_PASSWORD,
    staticDir,
  });
  const server = app.listen(config.PORT, (error) => {
    if (error) {
      console.error('Failed to start:', error.message);
      process.exit(1);
    }
    console.log(`Server is listening on port ${config.PORT}`);
  });

  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    server.close(async () => {
      await pool.end();
      console.log('Server stopped');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((error: unknown) => {
  console.error('Failed to start:', describeError(error));
  process.exit(1);
});
