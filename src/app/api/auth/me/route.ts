import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';

export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json({ user }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ error: 'AUTH_UNAVAILABLE' }, { status: 503 }); }
}
