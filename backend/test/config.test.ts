import { describe, expect, it } from 'vitest';
import { parseConfig, parseMigrationConfig } from '../src/config.ts';

const DATABASE_URL = 'postgres://app:app@db:5432/app';

describe('parseConfig', () => {
  it('applies defaults', () => {
    expect(parseConfig({ DATABASE_URL, OWNER_PASSWORD: 'secret' })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      OWNER_PASSWORD: 'secret',
    });
  });

  it('names the invalid variable', () => {
    expect(() => parseConfig({})).toThrow(/DATABASE_URL/);
  });

  // Docker Compose passes an empty string when the variable is not set on the host.
  it.each([undefined, ''])('requires the owner password, not %j', (password) => {
    expect(() => parseConfig({ DATABASE_URL, OWNER_PASSWORD: password })).toThrow(
      /Set the password.*\n.*OWNER_PASSWORD/,
    );
  });
});

describe('parseMigrationConfig', () => {
  it('does not require the owner password', () => {
    expect(parseMigrationConfig({ DATABASE_URL })).toEqual({ DATABASE_URL });
  });
});
