/** Live queries: screens re-render as soon as the local database changes. `undefined` = loading. */
import { useLiveQuery } from 'dexie-react-hooks';
import { isEmptyContent } from '../domain/templates';
import { db } from './db';
import { bankOf, pagesOf, questionsOfSet, setsOf } from './drafts';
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

/** Every draft with its names and set count, newest first. */
export const useProjects = () =>
  useLiveQuery(async () => {
    const [projects, schools, classes, sets] = await Promise.all([db.draft_projects.toArray(), db.schools.toArray(), db.classes.toArray(), db.question_sets.toArray()]);
    return alive(projects)
      .map((project) => ({
        project,
        school: schools.find((s) => s.id === project.school_id),
        klass: classes.find((c) => c.id === project.class_id),
        sets: alive(sets).filter((s) => s.draft_project_id === project.id).length,
      }))
      .sort((a, b) => b.project.created_at.localeCompare(a.project.created_at));
  }, []);

export const useProject = (id: string) =>
  useLiveQuery(async () => {
    const project = await db.draft_projects.get(id);
    if (!project || project.deleted_at) return null;
    return { project, school: await db.schools.get(project.school_id), klass: await db.classes.get(project.class_id) };
  }, [id]);

/** The draft's sets, each with how many questions and pages it has. */
export const useSets = (projectId: string) =>
  useLiveQuery(async () => {
    const sets = await setsOf(projectId);
    return Promise.all(sets.map(async (set) => ({ set, questions: (await questionsOfSet(set.id)).length, pages: await db.set_pages.where('set_id').equals(set.id).count() })));
  }, [projectId]);

export const useSet = (id: string) =>
  useLiveQuery(async () => {
    const set = await db.question_sets.get(id);
    return set && !set.deleted_at ? set : null;
  }, [id]);

export const usePages = (setId: string) => useLiveQuery(() => pagesOf(setId), [setId]);
export const useSetQuestions = (setId: string) => useLiveQuery(() => questionsOfSet(setId), [setId]);

/** The class's bank, and the set number each question came from. */
export const useBank = (classId: string | undefined) =>
  useLiveQuery(async () => {
    if (!classId) return undefined;
    const sets = await db.question_sets.where('class_id').equals(classId).toArray();
    return { questions: await bankOf(classId), setNo: new Map(sets.map((s) => [s.id, s.set_no])) };
  }, [classId]);

/** True when the AI's answer for this set stopped before the end. */
export const useCut = (setId: string) => useLiveQuery(async () => !!(await db.meta.get(`cut:${setId}`)), [setId], false);
