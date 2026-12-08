/**
 * Runs the real schema in PGlite (Postgres in WASM) and syncs the app's own rows through it,
 * so a column name or RLS mistake fails here and not on her phone.
 */
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { _setDB, db, PatraDB } from '../db/db';
import { addClass, addQuestion, addSchool, createPaper, moveQuestion, patch, questionsOf, saveAvatar, saveName } from '../db/repo';
import { newContent } from '../domain/templates';
import type { School } from '../domain/types';
import { pendingCount, syncAll } from './engine';
import { conflictKey, type Remote, type RemoteRow } from './remote';

const MOM = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
let pg: PGlite;

beforeAll(async () => {
  pg = new PGlite();
  // the parts of Supabase the migration relies on
  await pg.exec(`
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
  `);
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) {
    const sql = readFileSync(new URL(file, dir), 'utf8');
    await pg.exec(sql);
    await pg.exec(sql); // running it twice must be safe
  }
});

const as = async (user: string) => {
  await pg.exec(`reset role; set app.uid = '${user}'; set role authenticated;`);
};

const remote = (user: string): Remote => ({
  async upsert(table, rows) {
    await as(user);
    for (const row of rows) {
      const cols = Object.keys(row);
      const quoted = cols.map((c) => `"${c}"`);
      const values = cols.map((c) => (c === 'content' ? JSON.stringify(row[c]) : row[c]));
      await pg.query(
        `insert into public.${table} (${quoted}) values (${cols.map((_, i) => `$${i + 1}`)})
         on conflict (${conflictKey(table)}) do update set ${quoted.map((c) => `${c} = excluded.${c}`)}`,
        values,
      );
    }
  },
  async pullAfter(table, cursor, limit) {
    await as(user);
    const res = await pg.query<Record<string, unknown>>(
      `select to_jsonb(t) as row from public.${table} t
       ${cursor ? 'where (server_modified_at, id) > ($2::timestamptz, $3::uuid)' : ''} order by server_modified_at, id limit $1`,
      cursor ? [limit, cursor.ts, cursor.id] : [limit],
    );
    return res.rows.map((r) => r.row as RemoteRow);
  },
});

describe('sync against the real schema', () => {
  it('pushes every table, restores them on a new phone and keeps other users out', async () => {
    _setDB(new PatraDB('phone-a'));
    await saveName('सीता');
    await saveAvatar('data:image/jpeg;base64,AAAA');
    const school = await addSchool('आदर्श विद्यालय', 'पोखरा');
    const klass = await addClass(school.id, 9, 'कक्षा ९', 'क');
    const paper = await createPaper({
      school_id: school.id, class_id: klass.id, subject: 'अनिवार्य नेपाली', exam_name: 'प्रथम त्रैमासिक परीक्षा',
      full_marks: 75, pass_marks: null, time: '३ घण्टा', instructions: '', status: 'draft',
    });
    const content = newContent('long');
    if (content.type === 'long') content.data = { text: 'प्रश्न', marks: 2.5 };
    const first = await addQuestion(paper.id, content, 'क');
    const second = await addQuestion(paper.id, newContent('passage'), 'ख');

    const sent = await syncAll(remote(MOM));
    expect(sent.error).toBeNull();
    expect(sent.pushed).toBe(6);
    expect(await pendingCount()).toBe(0);

    _setDB(new PatraDB('phone-b'));
    expect((await syncAll(remote(MOM))).error).toBeNull();
    const restored = await questionsOf(paper.id);
    expect(restored.map((q) => q.id)).toEqual([first.id, second.id]);
    expect(restored[0].marks).toBe(2.5);
    expect(restored[0].content).toEqual(content);
    expect((await db.profiles.toArray())[0]).toMatchObject({ display_name: 'सीता', avatar: 'data:image/jpeg;base64,AAAA' });

    // a move on phone B reaches the server and joins the other group
    await moveQuestion(paper.id, second.id, 0);
    expect((await syncAll(remote(MOM))).error).toBeNull();
    expect((await questionsOf(paper.id))[0]).toMatchObject({ id: second.id, group_label: 'क' });

    await as(OTHER);
    for (const t of ['schools', 'classes', 'papers', 'questions', 'profiles']) {
      expect((await pg.query(`select * from public.${t}`)).rows).toHaveLength(0);
    }
  });

  it('never lets an older edit overwrite a newer one', async () => {
    _setDB(new PatraDB('phone-c'));
    await syncAll(remote(MOM));
    const school = (await db.schools.toArray())[0] as School;
    await patch<School>('schools', school.id, { name: 'नयाँ नाम' });
    await syncAll(remote(MOM));
    await remote(MOM).upsert('schools', [{ id: school.id, name: 'पुरानो', updated_at: school.updated_at }]);
    await as(MOM);
    expect((await pg.query<{ name: string }>('select name from public.schools')).rows[0].name).toBe('नयाँ नाम');
  });

  it('keeps changes on the phone when the server fails', async () => {
    _setDB(new PatraDB('phone-d'));
    await addSchool('अर्को विद्यालय');
    const broken: Remote = { upsert: async () => { throw new TypeError('Failed to fetch'); }, pullAfter: async () => [] };
    expect((await syncAll(broken)).error?.kind).toBe('offline');
    expect(await pendingCount()).toBe(1);
  });
});
