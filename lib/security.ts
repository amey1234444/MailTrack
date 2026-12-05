import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  timingSafeEqual,
} from 'node:crypto';
import { query } from './db';
import { isIP } from 'node:net';
export const id = () => randomBytes(18).toString('base64url');
export const token = () => randomBytes(32).toString('base64url');
export const hash = (s: string) => createHash('sha256').update(s).digest('hex');
function key() {
  const k = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY || '', 'base64');
  if (k.length !== 32)
    throw new Error('TOKEN_ENCRYPTION_KEY must be 32 random bytes encoded as base64');
  return k;
}
export function seal(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
}
export function unseal(value: string) {
  const data = Buffer.from(value, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8');
}
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function origin() {
  const u = new URL(
    process.env.APP_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : 'http://localhost:3000'),
  );
  if (u.protocol !== 'https:' && u.hostname !== 'localhost')
    throw new Error('APP_URL must use HTTPS');
  return u.origin;
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}
export function sameOrigin(req: Request) {
  if (req.headers.get('sec-fetch-site') === 'cross-site' || req.headers.get('origin') !== origin())
    throw new HttpError(403, 'Request origin is not allowed');
}
export async function rateLimit(key: string, max: number, seconds: number) {
  const [r] = await query(
    `INSERT INTO rate_limits(key,hits,reset_at) VALUES($1,1,now()+$2*interval '1 second') ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.reset_at<now() THEN 1 ELSE rate_limits.hits+1 END, reset_at=CASE WHEN rate_limits.reset_at<now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END RETURNING hits, GREATEST(1,CEIL(EXTRACT(EPOCH FROM(reset_at-now()))))::int AS retry_after`,
    [key, seconds],
  );
  if (r.hits > max)
    throw new HttpError(
      429,
      'Too many requests. Please try again later.',
      r.retry_after || seconds,
    );
}
export function configured() {
  return ['DATABASE_URL', 'TOKEN_ENCRYPTION_KEY'].every((k) => !!process.env[k]);
}
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

// Vercel overwrites this header. Never trust arbitrary client X-Forwarded-For.
export function clientAddress(req: Request) {
  const value = process.env.VERCEL === '1' ? req.headers.get('x-vercel-forwarded-for')?.trim() : '';
  return value && isIP(value) ? value : 'unknown';
}
export async function requestLimit(req: Request) {
  const path = new URL(req.url).pathname;
  // Cron authenticates its bearer secret before performing any database work.
  if (path === '/api/cron') return;
  const bucket = hash(clientAddress(req));
  const login = path.startsWith('/api/auth/');
  await rateLimit(`request:${login ? 'auth' : 'api'}:${bucket}`, login ? 40 : 600, 60);
}
