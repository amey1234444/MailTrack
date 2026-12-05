import { ZodError } from 'zod';
import { HttpError, sameOrigin, requestLimit } from './security';
export function api(handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) sameOrigin(req);
      await requestLimit(req);
      const response = await handler(req);
      const headers = new Headers(response.headers);
      headers.set('Cache-Control', 'private, no-store');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch (e) {
      if (e instanceof HttpError)
        return Response.json(
          { error: e.message },
          {
            status: e.status,
            headers: {
              'Cache-Control': 'no-store',
              ...(e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {}),
            },
          },
        );
      if (e instanceof ZodError)
        return Response.json(
          { error: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
          { status: 400, headers: { 'Cache-Control': 'no-store' } },
        );
      console.error('API failure', e instanceof Error ? e.name : 'UnknownError');
      return Response.json(
        {
          error:
            'The request could not be completed. Check configuration or reconnect your mailbox and try again.',
        },
        { status: 500, headers: { 'Cache-Control': 'no-store' } },
      );
    }
  };
}
export async function readBody(req: Request, limit = 100000) {
  const declared = req.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit))
    throw new HttpError(413, 'Request is too large');
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new HttpError(413, 'Request is too large');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
export async function json(req: Request) {
  if (
    (req.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase() !==
    'application/json'
  )
    throw new HttpError(415, 'Use application/json');
  const bytes = await readBody(req);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}
