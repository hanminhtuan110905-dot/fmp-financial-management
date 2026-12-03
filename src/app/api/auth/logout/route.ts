import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { sameOrigin, SESSION_COOKIE, tokenHash } from '@/lib/auth';

export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'BAD_ORIGIN' }, { status: 403 });
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  try {
    if (token && /^[a-f0-9]{64}$/.test(token)) await getDbPool().query('DELETE FROM user_sessions WHERE token_hash = $1', [tokenHash(token)]);
    const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  } catch { return NextResponse.json({ error: 'AUTH_UNAVAILABLE' }, { status: 503 }); }
}
