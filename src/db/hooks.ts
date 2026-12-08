/** Live queries: screens re-render as soon as the local database changes. `undefined` = loading. */
import { useLiveQuery } from 'dexie-react-hooks';
import { isEmptyContent } from '../domain/templates';
import { db } from './db';
import { alive, PROFILE_ID, questionsOf } from './repo';

const byCreated = <T extends { created_at: string }>(rows: T[]) => rows.sort((a, b) => a.created_at.localeCompare(b.created_at));

export const useSchools = () => useLiveQuery(async () => byCreated(alive(await db.schools.toArray())), []);

export const useClasses = (schoolId?: string) =>
  useLiveQuery(async () => {
    const rows = alive(schoolId ? await db.classes.where('school_id').equals(schoolId).toArray() : await db.classes.toArray());
    return rows.sort((a, b) => (a.grade ?? 99) - (b.grade ?? 99) || a.name.localeCompare(b.name) || a.section.localeCompare(b.section));
  }, [schoolId]);

export const useQuestions = (paperId: string) => useLiveQuery(() => questionsOf(paperId), [paperId]);

export const usePaper = (id: string) =>
  useLiveQuery(async () => {
    const paper = await db.papers.get(id);
    if (!paper || paper.deleted_at) return null;
    return { paper, school: await db.schools.get(paper.school_id), klass: await db.classes.get(paper.class_id) };
  }, [id]);

/** Every paper with its names, newest activity first. */
export const usePapers = () =>
  useLiveQuery(async () => {
    const [papers, schools, classes, questions] = await Promise.all([db.papers.toArray(), db.schools.toArray(), db.classes.toArray(), db.questions.toArray()]);
    return alive(papers)
      .map((paper) => {
        const own = alive(questions).filter((q) => q.paper_id === paper.id);
        return {
          paper,
          school: schools.find((s) => s.id === paper.school_id),
          klass: classes.find((c) => c.id === paper.class_id),
          written: own.filter((q) => !isEmptyContent(q.content)).length,
          touched: own.reduce((t, q) => (q.updated_at > t ? q.updated_at : t), paper.updated_at),
        };
      })
      .sort((a, b) => b.touched.localeCompare(a.touched));
  }, []);

export const useProfile = () => useLiveQuery(async () => (await db.profiles.get(PROFILE_ID))?.display_name ?? '', []);
export const useAvatar = () => useLiveQuery(async () => (await db.profiles.get(PROFILE_ID))?.avatar ?? null, []);
