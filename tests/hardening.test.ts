import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { clientAddress, sameOrigin } from '@/lib/security';
import { readBody, json } from '@/lib/http';
beforeEach(() => {
  process.env.APP_URL = 'https://mail.example.com';
});
afterEach(() => {
  vi.unstubAllEnvs();
});
it('uses only a platform-verified IP and ignores spoofed forwarded headers', () => {
  vi.stubEnv('VERCEL', '1');
  const req = new Request('https://mail.example.com', {
    headers: { 'x-forwarded-for': '1.2.3.4', 'x-vercel-forwarded-for': '192.0.2.1' },
  });
  expect(clientAddress(req)).toBe('192.0.2.1');
  expect(
    clientAddress(
      new Request('https://mail.example.com', { headers: { 'x-forwarded-for': '1.2.3.4' } }),
    ),
  ).toBe('unknown');
  vi.stubEnv('VERCEL', '');
  expect(clientAddress(req)).toBe('unknown');
});
it('rejects a cross-site fetch even with an inconsistent Origin header', () => {
  expect(() =>
    sameOrigin(
      new Request('https://mail.example.com', {
        headers: { origin: 'https://mail.example.com', 'sec-fetch-site': 'cross-site' },
      }),
    ),
  ).toThrow();
});
it('bounds streamed bodies without relying on Content-Length', async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    pull(c) {
      c.enqueue(new Uint8Array(60000));
    },
    cancel() {
      cancelled = true;
    },
  });
  const req = new Request('https://mail.example.com', {
    method: 'POST',
    body: stream,
    duplex: 'half',
  } as RequestInit);
  await expect(readBody(req)).rejects.toMatchObject({ status: 413 });
  expect(cancelled).toBe(true);
});
it('enforces the byte limit for multibyte input and rejects non-JSON forms', async () => {
  await expect(
    json(
      new Request('https://mail.example.com', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify('界'.repeat(40000)),
      }),
    ),
  ).rejects.toMatchObject({ status: 413 });
  await expect(
    json(
      new Request('https://mail.example.com', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: '{}',
      }),
    ),
  ).rejects.toMatchObject({ status: 415 });
});

it('sets fresh nonce-based CSP for protected HTML and never enables unsafe-inline scripts', async () => {
  const { proxy } = await import('@/proxy');
  const { NextRequest } = await import('next/server');
  const a = proxy(new NextRequest('https://mail.example.com/workspace'));
  const b = proxy(new NextRequest('https://mail.example.com/workspace'));
  const policy = a.headers.get('content-security-policy')!;
  expect(policy).toContain("'strict-dynamic'");
  expect(policy.match(/script-src[^;]+/)?.[0]).not.toContain('unsafe-inline');
  expect(policy).not.toBe(b.headers.get('content-security-policy'));
  expect(a.headers.get('cache-control')).toContain('no-store');
});
