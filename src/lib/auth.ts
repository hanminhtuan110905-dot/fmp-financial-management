import { createHash, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextRequest } from 'next/server';
import { getDbPool } from '@/lib/db';

const scrypt = promisify(scryptCallback);
export const SESSION_COOKIE = 'fmp_demo_session';
export type SessionUser = { managesUsers:boolean; id: string; username: string; displayName: string; role: 'maker' | 'checker' | 'viewer'; branchId: string | null };

export function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, saltHex, expectedHex] = stored.split(':');
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(saltHex ?? '') || !/^[a-f0-9]{128}$/.test(expectedHex ?? '')) return false;
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), 64) as Buffer;
  return timingSafeEqual(actual, Buffer.from(expectedHex, 'hex'));
}

export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const configured = process.env.FMP_APP_ORIGIN;
  if (configured) return origin === configured;
  const host = request.headers.get('host');
  return !!host && origin === new URL(request.url).protocol + '//' + host;
}

export async function getSessionUser(request: NextRequest): Promise<SessionUser | null> {
  return readSession(request.cookies.get(SESSION_COOKIE)?.value);
}

export async function readSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const result = await getDbPool().query<{
    manages_users:boolean; id: string; username: string; display_name: string; role: SessionUser['role']; branch_id: string | null;
  }>(
    `SELECT u.manages_users,u.id, u.username, u.display_name, u.role, u.branch_id
     FROM user_sessions s JOIN app_users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.is_active`,
    [tokenHash(token)],
  );
  const row = result.rows[0];
  return row ? { managesUsers:row.manages_users, id: row.id, username: row.username, displayName: row.display_name, role: row.role, branchId: row.branch_id } : null;
}
