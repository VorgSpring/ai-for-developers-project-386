import { z } from 'zod';

const OWNER_PASSWORD_ERROR = 'Set the password the calendar owner signs in with';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  OWNER_PASSWORD: z.string(OWNER_PASSWORD_ERROR).min(1, OWNER_PASSWORD_ERROR),
});

const migrationEnvSchema = envSchema.pick({ DATABASE_URL: true });

export type Config = z.infer<typeof envSchema>;

function parseEnv<T>(schema: z.ZodType<T>, env: NodeJS.ProcessEnv): T {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const parseConfig = (env: NodeJS.ProcessEnv): Config => parseEnv(envSchema, env);

/** Migrations need only the database, so they run without the owner password. */
export const parseMigrationConfig = (env: NodeJS.ProcessEnv) => parseEnv(migrationEnvSchema, env);
