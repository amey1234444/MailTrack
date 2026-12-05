import { cookies } from 'next/headers';
import { api } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { hash } from '@/lib/security';
export const DELETE = api(async () => {
  const user = await requireUser();
  const current = (await cookies()).get('mt_session')!.value;
  await query('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [user.id, hash(current)]);
  return Response.json({ ok: true });
});
