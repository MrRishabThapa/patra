/**
 * Sync engine (the one Dreams uses). The local database is the source of truth for the UI.
 *  - push: dirty rows in batches; `dirty` clears only after success and only if unchanged since
 *  - pull: per table, rows after the stored (server_modified_at, id) cursor
 *  - conflicts: last write wins by updated_at (the server trigger also ignores stale updates)
 */
import { db, SYNCED_TABLES, type SyncedTable } from '../../../core/db/db';
import { classify, type SyncError } from './errors';
import type { Cursor, Remote, RemoteRow } from './remote';

export const BATCH = 200;
const TIMES = ['created_at', 'updated_at', 'deleted_at'];

const cursorKey = (t: SyncedTable) => `sync:cursor:${t}`;
const getCursor = async (t: SyncedTable) => ((await db.meta.get(cursorKey(t)))?.value as Cursor | null | undefined) ?? null;

export async function resetCursors(): Promise<void> {
  for (const t of SYNCED_TABLES) await db.meta.delete(cursorKey(t));
}

export function toRemote(row: Record<string, unknown>): Record<string, unknown> {
  const { dirty: _d, ...rest } = row;
  return rest;
}

export function toLocal(r: RemoteRow): Record<string, unknown> {
  const { user_id: _u, server_modified_at: _s, ...rest } = r;
  for (const f of TIMES) {
    const v = rest[f];
    if (typeof v === 'string' && v) rest[f] = new Date(v).toISOString();
  }
  // numeric columns can arrive as strings
  for (const f of ['marks', 'full_marks', 'pass_marks']) if (typeof rest[f] === 'string') rest[f] = Number(rest[f]);
  return rest;
}

export async function pushTable(remote: Remote, name: SyncedTable, batch = BATCH): Promise<number> {
  const table = db.table(name);
  const dirty = (await table.where('dirty').equals(1).toArray()) as Record<string, unknown>[];
  for (let i = 0; i < dirty.length; i += batch) {
    const chunk = dirty.slice(i, i + batch);
    await remote.upsert(name, chunk.map(toRemote));
    await db.transaction('rw', table, async () => {
      for (const r of chunk) {
        const now = await table.get(r.id as string);
        if (now && now.dirty === 1 && now.updated_at === r.updated_at) await table.update(r.id as string, { dirty: 0 });
      }
    });
  }
  return dirty.length;
}

export async function pullTable(remote: Remote, name: SyncedTable, batch = BATCH): Promise<number> {
  const table = db.table(name);
  let cursor = await getCursor(name);
  let applied = 0;
  for (;;) {
    const rows = await remote.pullAfter(name, cursor, batch);
    if (!rows.length) break;
    await db.transaction('rw', table, db.meta, async () => {
      for (const r of rows) {
        const incoming = toLocal(r);
        const local = await table.get(r.id);
        if (!local || local.dirty !== 1 || String(incoming.updated_at) > String(local.updated_at)) {
          await table.put({ ...incoming, dirty: 0 });
          applied++;
        }
      }
      const last = rows[rows.length - 1];
      cursor = { ts: last.server_modified_at, id: last.id };
      await db.meta.put({ key: cursorKey(name), value: cursor });
    });
    if (rows.length < batch) break;
  }
  return applied;
}

/** Push every table, then pull every table. Stops at the first error; nothing is lost. */
export async function syncAll(remote: Remote): Promise<{ pushed: number; pulled: number; error: SyncError | null }> {
  let pushed = 0;
  let pulled = 0;
  try {
    for (const t of SYNCED_TABLES) pushed += await pushTable(remote, t);
    for (const t of SYNCED_TABLES) pulled += await pullTable(remote, t);
    await db.meta.put({ key: 'sync:lastSyncedAt', value: new Date().toISOString() });
    return { pushed, pulled, error: null };
  } catch (e) {
    return { pushed, pulled, error: classify(e) };
  }
}

export async function pendingCount(): Promise<number> {
  let n = 0;
  for (const t of SYNCED_TABLES) n += await db.table(t).where('dirty').equals(1).count();
  return n;
}
