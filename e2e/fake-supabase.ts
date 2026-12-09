/** Enough of Supabase for the app in the browser tests: password sign-in, upsert and pull. */
import type { BrowserContext } from '@playwright/test';

export type Row = Record<string, unknown> & { id: string };

export class FakeSupabase {
  tables: Record<string, Map<string, Row>> = {};
  reachable = true;
  private clock = 0;

  rows = (table: string) => [...(this.tables[table]?.values() ?? [])];

  async attach(context: BrowserContext) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    await context.route('https://patra-test.supabase.co/**', (route) => {
      if (!this.reachable) return route.abort('internetdisconnected');
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const url = new URL(request.url());
      const json = (status: number, body: unknown) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
      if (url.pathname === '/auth/v1/token') {
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const user = { id: '11111111-1111-4111-8111-111111111111', email: 'teacher@example.com', aud: 'authenticated' };
        const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
        return json(200, { access_token: `${part({ alg: 'HS256' })}.${part({ sub: user.id, exp })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'test', user });
      }
      const table = url.pathname.split('/').pop()!;
      const store = (this.tables[table] ??= new Map());
      if (request.method() === 'POST') {
        for (const row of request.postDataJSON() as Row[]) store.set(row.id, { ...row, server_modified_at: new Date(Date.UTC(2026, 0, 1) + ++this.clock).toISOString() });
        return json(201, []);
      }
      const after = /server_modified_at\.gt\."([^"]+)"/.exec(url.searchParams.get('or') ?? '')?.[1] ?? '';
      return json(200, this.rows(table).filter((r) => String(r.server_modified_at) > after).sort((a, b) => String(a.server_modified_at).localeCompare(String(b.server_modified_at))));
    });
  }
}

