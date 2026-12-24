import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config.ts';

describe('parseConfig', () => {
  it('applies defaults', () => {
    expect(parseConfig({ DATABASE_URL: 'postgres://app:app@db:5432/app' })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL: 'postgres://app:app@db:5432/app',
    });
  });

  it('names the invalid variable', () => {
    expect(() => parseConfig({})).toThrow(/DATABASE_URL/);
  });
});
