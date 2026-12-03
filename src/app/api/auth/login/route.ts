import { withinLimit } from "@/lib/controls";
import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { sameOrigin, SESSION_COOKIE, tokenHash, verifyPassword } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'BAD_ORIGIN' }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 }); }
  if (!input || typeof input !== 'object') return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  const { username, password } = input as Record<string, unknown>;
  if (typeof username !== 'string' || !/^[a-z0-9_]{1,80}$/.test(username) || typeof password !== 'string' || password.length > 1024 || !password) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  }

  if (!await withinLimit("login-total","all",1200) || !await withinLimit("login", username, 30)) return NextResponse.json({error:"TOO_MANY_REQUESTS"},{status:429});
  let client;
  try { client = await getDbPool().connect(); }
  catch { return NextResponse.json({ error: 'AUTH_UNAVAILABLE' }, { status: 503 }); }
  try {
    await client.query('BEGIN');
    const found = await client.query<{ id: string; password_hash: string; is_active: boolean; locked: boolean }>(
      'SELECT id, password_hash, is_active, locked_until > NOW() AS locked FROM app_users WHERE username = $1 FOR UPDATE',
      [username],
    );
    const row = found.rows[0];
    const correct = row && row.is_active && !row.locked ? await verifyPassword(password, row.password_hash) : false;
    await client.query("INSERT INTO auth_events(username,success) VALUES($1,$2)",[username,correct]);
    if (!correct) {
      if (row && row.is_active && !row.locked) await client.query(
        `UPDATE app_users SET failed_logins = failed_logins + 1,
         locked_until = CASE WHEN failed_logins + 1 >= 5 THEN NOW() + INTERVAL '15 minutes' ELSE NULL END
         WHERE id = $1`, [row.id],
      );
      await client.query('COMMIT');
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }
    const token = randomBytes(32).toString('hex');
    await client.query('UPDATE app_users SET failed_logins = 0, locked_until = NULL WHERE id = $1', [row.id]);
    await client.query(
      "INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, NOW() + INTERVAL '8 hours')",
      [tokenHash(token), row.id],
    );
    await client.query('COMMIT');
    const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    response.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 8 * 60 * 60 });
    return response;
  } catch (error) {
    console.error('auth.transaction',error instanceof Error ? error.name : 'unknown');
    await client.query('ROLLBACK').catch(() => undefined);
    return NextResponse.json({ error: 'AUTH_UNAVAILABLE' }, { status: 503 });
  } finally {
    client.release();
  }
}
