import type { SupabaseClient } from '@supabase/supabase-js';
import type { SyncedTable } from '../../../core/db/db';
import { classify } from './errors';

/** Composite pull cursor: rows strictly after (server_modified_at, id). */
export interface Cursor {
  ts: string;
  id: string;
}

export type RemoteRow = Record<string, unknown> & { id: string; updated_at: string; server_modified_at: string };

/** What the engine needs from the server (supabase-js here, PGlite in tests). */
export interface Remote {
  upsert(table: SyncedTable, rows: Record<string, unknown>[]): Promise<void>;
  pullAfter(table: SyncedTable, cursor: Cursor | null, limit: number): Promise<RemoteRow[]>;
}

export const conflictKey = (table: SyncedTable) => (table === 'profiles' ? 'user_id,id' : 'id');

/** PostgREST filter values containing . : + , need double quotes. */
const q = (v: string) => `"${v.replace(/"/g, '\\"')}"`;

export function supabaseRemote(sb: SupabaseClient): Remote {
  const run = async <T extends { error: unknown; status: number }>(query: PromiseLike<T>): Promise<T> => {
    let res: T;
    try {
      res = await query;
    } catch (e) {
      throw classify(e);
    }
    if (res.error) throw classify(res.error, res.status);
    return res;
  };
  return {
    async upsert(table, rows) {
      await run(sb.from(table).upsert(rows, { onConflict: conflictKey(table) }));
    },
    async pullAfter(table, cursor, limit) {
      let query = sb.from(table).select('*').order('server_modified_at').order('id').limit(limit);
      if (cursor) query = query.or(`server_modified_at.gt.${q(cursor.ts)},and(server_modified_at.eq.${q(cursor.ts)},id.gt.${cursor.id})`);
      return ((await run(query)).data ?? []) as RemoteRow[];
    },
  };
}
