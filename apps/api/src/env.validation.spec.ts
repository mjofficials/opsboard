import 'reflect-metadata'; // Nest normally loads this
import { validate } from './env.validation.js';

describe('Environment variables', () => {
  const env = { DATABASE_URL: 'x', SUPABASE_URL: 'x', SUPABASE_KEY: 'x' };

  it('refuse a weak JWT_SECRET in production only', () => {
    expect(() => validate({ ...env, NODE_ENV: 'production', JWT_SECRET: 'super-secret' })).toThrow(/at least 32/);
    expect(() => validate({ ...env, NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32) })).not.toThrow();
    expect(() => validate({ ...env, JWT_SECRET: 'local' })).not.toThrow();
  });
});
