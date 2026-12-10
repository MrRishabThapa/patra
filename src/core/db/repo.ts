/**
 * Every write goes through here: it stamps updated_at, marks the row dirty for sync and tells
 * the sync controller. Deletes are soft (deleted_at), so they sync like any other edit.
 */
import { blockMarks } from '../domain/templates';
import type { Base, Content, GroupLabel, Paper, Profile, Question, School, SchoolClass } from '../domain/types';
import { uid } from '../lib/nepali';
import { db, type SyncedTable } from './db';

const listeners = new Set<() => void>();
export const onWrite = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const wrote = () => listeners.forEach((f) => f());

export const PROFILE_ID = '00000000-0000-4000-8000-000000000001';

export type Fields<T> = Omit<T, keyof Base>;
const table = (name: SyncedTable) => db.table(name);

/** Never goes backwards, even if the phone clock does. */
function stamp(previous?: string): string {
  const now = Date.now();
  const before = previous ? Date.parse(previous) : 0;
  return new Date(Math.max(now, before + 1)).toISOString();
}

export async function create<T extends Base>(name: SyncedTable, fields: Fields<T>, id: string = uid()): Promise<T> {
  const at = stamp();
  const row = { ...fields, id, created_at: at, updated_at: at, deleted_at: null, dirty: 1 } as unknown as T;
  await table(name).put(row);
  wrote();
  return row;
}

export async function patch<T extends Base>(name: SyncedTable, id: string, changes: Partial<T>): Promise<void> {
  await db.transaction('rw', table(name), async () => {
    const row = (await table(name).get(id)) as T | undefined;
    if (row) await table(name).put({ ...row, ...changes, updated_at: stamp(row.updated_at), dirty: 1 });
  });
  wrote();
}

export const remove = (name: SyncedTable, id: string) => patch(name, id, { deleted_at: new Date().toISOString() });
export const restore = (name: SyncedTable, id: string) => patch(name, id, { deleted_at: null });

export const alive = <T extends Base>(rows: T[]): T[] => rows.filter((r) => !r.deleted_at);

/* ---------- schools, classes, profile ---------- */

export const addSchool = (name: string, address = '') => create<School>('schools', { name: name.trim(), address: address.trim() });

export const addClass = (school_id: string, grade: number | null, name: string, section = '') =>
  create<SchoolClass>('classes', { school_id, grade, name: name.trim(), section: section.trim() });

/** A school or class with papers or drafts can't be deleted: they show its name. */
export const papersUsing = async (key: 'school_id' | 'class_id', id: string) =>
  alive(await db.papers.where(key).equals(id).toArray()).length + alive(await db.draft_projects.toArray()).filter((p) => p[key] === id).length;

export async function deleteSchool(id: string): Promise<boolean> {
  if (await papersUsing('school_id', id)) return false;
  for (const c of alive(await db.classes.where('school_id').equals(id).toArray())) await remove('classes', c.id);
  await remove('schools', id);
  return true;
}

export async function deleteClass(id: string): Promise<boolean> {
  if (await papersUsing('class_id', id)) return false;
  await remove('classes', id);
  return true;
}

async function saveProfile(changes: Partial<Fields<Profile>>): Promise<void> {
  if (await db.profiles.get(PROFILE_ID)) await patch<Profile>('profiles', PROFILE_ID, { ...changes, deleted_at: null });
  else await create<Profile>('profiles', { display_name: '', ...changes }, PROFILE_ID);
}

export const saveName = (display_name: string) => saveProfile({ display_name });
export const saveAvatar = (avatar: string | null) => saveProfile({ avatar });

/* ---------- papers and questions ---------- */

export const createPaper = (fields: Fields<Paper>) => create<Paper>('papers', fields);

export async function deletePaper(id: string): Promise<void> {
  await remove('papers', id);
}

export async function questionsOf(paperId: string): Promise<Question[]> {
  const rows = alive(await db.questions.where('paper_id').equals(paperId).toArray());
  return rows.sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
}

const fields = (content: Content) => ({ content, template_type: content.type, marks: blockMarks(content) });

export async function addQuestion(paperId: string, content: Content, group: GroupLabel | null, id?: string): Promise<Question> {
  const last = (await questionsOf(paperId)).at(-1);
  return create<Question>('questions', { paper_id: paperId, sort_order: last ? last.sort_order + 1 : 0, group_label: group, ...fields(content) }, id);
}

/** Autosave target: creates the question on the first change, updates it after that. */
export async function saveQuestion(paperId: string, id: string, content: Content, group: GroupLabel | null): Promise<void> {
  if (await db.questions.get(id)) await patch<Question>('questions', id, { group_label: group, ...fields(content) });
  else await addQuestion(paperId, content, group, id);
}

/** Writes the new order (only the rows that moved). */
async function renumber(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    const row = await db.questions.get(ids[i]);
    if (row && row.sort_order !== i) await patch<Question>('questions', ids[i], { sort_order: i });
  }
}

/** Moves a question to another position; it joins the group of the question it displaces. */
export async function moveQuestion(paperId: string, id: string, to: number): Promise<void> {
  const rows = await questionsOf(paperId);
  const from = rows.findIndex((q) => q.id === id);
  const target = Math.max(0, Math.min(rows.length - 1, to));
  if (from < 0 || from === target) return;
  const group = rows[target].group_label;
  const ids = rows.map((q) => q.id);
  ids.splice(target, 0, ...ids.splice(from, 1));
  if (rows[from].group_label !== group) await patch<Question>('questions', id, { group_label: group });
  await renumber(ids);
}

export async function duplicateQuestion(q: Question): Promise<void> {
  const copy = await addQuestion(q.paper_id, structuredClone(q.content), q.group_label);
  const ids = (await questionsOf(q.paper_id)).map((r) => r.id).filter((id) => id !== copy.id);
  ids.splice(ids.indexOf(q.id) + 1, 0, copy.id);
  await renumber(ids);
}
