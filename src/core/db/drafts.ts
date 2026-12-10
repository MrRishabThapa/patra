/** Draft projects, scanned sets, the question bank and turning a draft into a paper. */
import { DEFAULT_INSTRUCTIONS, presetFor } from '../domain/presets';
import type { Extracted } from '../domain/extract';
import { blockMarks, isEmptyContent } from '../domain/templates';
import type { BankQuestion, Content, DraftProject, GroupLabel, Paper, QuestionSet, SetPage, SetSource } from '../domain/types';
import { uid } from '../lib/nepali';
import { db } from './db';
import { addQuestion, alive, create, createPaper, patch, remove, type Fields } from './repo';

export const createProject = (school_id: string, class_id: string) =>
  create<DraftProject>('draft_projects', { school_id, class_id, title: '', kind: 'full', mode: 'random', target_marks: null, picks: [] });

export const saveProject = (id: string, changes: Partial<Fields<DraftProject>>) => patch<DraftProject>('draft_projects', id, changes);

export async function setsOf(projectId: string): Promise<QuestionSet[]> {
  return alive(await db.question_sets.where('draft_project_id').equals(projectId).toArray()).sort((a, b) => a.set_no - b.set_no);
}

/** Sets are numbered through the whole class, so "सेट ३" means one thing in the bank. */
export async function addSet(project: DraftProject): Promise<QuestionSet> {
  const used = alive(await db.question_sets.where('class_id').equals(project.class_id).toArray()).map((s) => s.set_no);
  return create<QuestionSet>('question_sets', { draft_project_id: project.id, class_id: project.class_id, set_no: Math.max(0, ...used) + 1, source: 'photo', status: 'new' });
}

export const saveSet = (id: string, changes: Partial<Fields<QuestionSet>>) => patch<QuestionSet>('question_sets', id, changes);

/* ---------- pages (this phone only) ---------- */

export async function pagesOf(setId: string): Promise<SetPage[]> {
  return (await db.set_pages.where('set_id').equals(setId).toArray()).sort((a, b) => a.sort_order - b.sort_order);
}

export async function addPage(setId: string, kind: SetPage['kind'], data: string, source: SetSource): Promise<void> {
  await db.transaction('rw', db.set_pages, async () => {
    const last = (await pagesOf(setId)).at(-1);
    await db.set_pages.put({ id: uid(), set_id: setId, sort_order: last ? last.sort_order + 1 : 0, kind, data });
  });
  await saveSet(setId, { source });
}

export const replacePage = (id: string, data: string) => db.set_pages.update(id, { data });
export const removePage = (id: string) => db.set_pages.delete(id);
const dropPages = (setId: string) => db.set_pages.where('set_id').equals(setId).delete();

export async function movePage(setId: string, id: string, by: -1 | 1): Promise<void> {
  await db.transaction('rw', db.set_pages, async () => {
    const pages = await pagesOf(setId);
    const from = pages.findIndex((p) => p.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= pages.length) return;
    [pages[from], pages[to]] = [pages[to], pages[from]];
    for (let i = 0; i < pages.length; i++) await db.set_pages.update(pages[i].id, { sort_order: i });
  });
}

/* ---------- questions of a set and the bank ---------- */

const bySlot = (a: BankQuestion, b: BankQuestion) => (a.slot_number ?? 999) - (b.slot_number ?? 999) || a.created_at.localeCompare(b.created_at);

export async function questionsOfSet(setId: string): Promise<BankQuestion[]> {
  return alive(await db.bank_questions.where('set_id').equals(setId).toArray()).sort(bySlot);
}

const fields = (content: Content) => ({ content, template_type: content.type, marks: blockMarks(content) });

/** What the AI read, waiting for her to check. Reading again replaces the unchecked ones. */
export async function saveExtracted(set: QuestionSet, found: Extracted[]): Promise<void> {
  for (const old of await questionsOfSet(set.id)) await remove('bank_questions', old.id);
  for (const q of found) {
    await create<BankQuestion>('bank_questions', { class_id: set.class_id, set_id: set.id, slot_number: q.slot, group_label: q.group, approved: false, ...fields(q.content) });
  }
  await saveSet(set.id, { status: 'review' });
}

export const saveBankQuestion = (id: string, content: Content, group_label: GroupLabel | null, slot_number: number | null) =>
  patch<BankQuestion>('bank_questions', id, { group_label, slot_number, ...fields(content) });

/** Her check is done: into the bank, and the page photos are no longer needed. */
export async function approveSet(setId: string): Promise<void> {
  for (const q of await questionsOfSet(setId)) {
    if (isEmptyContent(q.content)) await remove('bank_questions', q.id);
    else if (!q.approved) await patch<BankQuestion>('bank_questions', q.id, { approved: true });
  }
  await saveSet(setId, { status: 'done' });
  await dropPages(setId);
  await db.meta.delete(`cut:${setId}`);
}

/** Everything she can mix for a class, from every draft. */
export async function bankOf(classId: string): Promise<BankQuestion[]> {
  return alive(await db.bank_questions.where('class_id').equals(classId).toArray())
    .filter((q) => q.approved && !isEmptyContent(q.content))
    .sort(bySlot);
}

export async function deleteSet(id: string): Promise<void> {
  for (const q of await questionsOfSet(id)) await remove('bank_questions', q.id);
  await dropPages(id);
  await remove('question_sets', id);
}

/** Checked questions stay in the class's bank; unfinished sets go with the draft. */
export async function deleteProject(id: string): Promise<void> {
  for (const set of await setsOf(id)) if (set.status !== 'done') await deleteSet(set.id);
  await remove('draft_projects', id);
}

/* ---------- into a paper ---------- */

export const SHORT_TEST_MARKS = 20;

/** The usual target for each kind of draft. */
export function defaultTarget(kind: DraftProject['kind'], grade: number | null | undefined): number | null {
  if (kind === 'short') return SHORT_TEST_MARKS;
  return kind === 'full' ? (presetFor(grade)?.full_marks ?? null) : null;
}

/** A normal paper in the builder, with its own copies of the questions in the order given. */
export async function makePaper(project: DraftProject, questions: BankQuestion[], total: number | null): Promise<Paper> {
  const preset = presetFor((await db.classes.get(project.class_id))?.grade);
  const full = project.kind === 'full';
  const paper = await createPaper({
    school_id: project.school_id,
    class_id: project.class_id,
    subject: 'अनिवार्य नेपाली',
    exam_name: project.kind === 'short' ? 'मासिक परीक्षा' : '',
    full_marks: total,
    pass_marks: null,
    time: full ? (preset?.time ?? '') : '',
    instructions: DEFAULT_INSTRUCTIONS,
    status: 'draft',
  });
  // समूह headings belong to a full exam, not to a short test
  for (const q of questions) await addQuestion(paper.id, structuredClone(q.content), full ? q.group_label : null);
  return paper;
}
