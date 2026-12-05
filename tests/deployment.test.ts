import { it, expect } from 'vitest';
import { validateEnvironment } from '../scripts/config.mjs';
import { spawnSync } from 'node:child_process';
const valid = {
  APP_URL: 'https://mail.example.com',
  DATABASE_URL: 'postgresql://user:pass@db.example.com/mail',
  TOKEN_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
  CRON_SECRET: 'x'.repeat(32),
};
it('accepts a complete production configuration', () =>
  expect(validateEnvironment(valid)).toEqual([]));
it('fails deployment when required credentials are missing', () =>
  expect(validateEnvironment({})).toContain('DATABASE_URL is required'));
it('rejects insecure origins and weak encryption keys', () => {
  const result = validateEnvironment({
    ...valid,
    APP_URL: 'http://mail.example.com/path',
    TOKEN_ENCRYPTION_KEY: 'bad',
  });
  expect(result).toContain('APP_URL must be a plain HTTPS origin');
  expect(result).toContain('TOKEN_ENCRYPTION_KEY must encode 32 bytes');
});

it('uses Vercel production URL without APP_URL or Google OAuth credentials', () => {
  expect(
    validateEnvironment({
      ...valid,
      APP_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: 'mailtrack.vercel.app',
    }),
  ).toEqual([]);
});

it.each(['preview', 'production'])('reports configuration failures safely in the %s build', (scope) => {
  const result = spawnSync(process.execPath, ['scripts/vercel-build.mjs'], {
    encoding: 'utf8',
    env: {
      NODE_ENV: 'production',
      VERCEL_ENV: scope,
      VERCEL_URL: 'mailtrack-ci.example.com',
      DATABASE_URL: 'postgresql://user:private-password@db.example.com/mail',
      TOKEN_ENCRYPTION_KEY: 'invalid-private-key',
    },
  });
  expect(result.status).toBe(1);
  expect(result.stdout).toContain(`configuration (${scope === 'preview' ? 'Preview' : 'Production'} environment)`);
  expect(result.stdout).toContain('CRON_SECRET is required');
  expect(result.stdout).toContain('TOKEN_ENCRYPTION_KEY must encode 32 bytes');
  expect(result.stdout).toContain('then redeploy');
  expect(result.stdout).not.toContain('private-password');
  expect(result.stdout).not.toContain('invalid-private-key');
  expect(result.stdout).not.toContain('deployment stage: tests');
  expect(result.stdout).not.toContain('deployment stage: database migration');
});
