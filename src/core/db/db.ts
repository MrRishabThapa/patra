import Dexie, { type Table } from 'dexie';
import { blockMarks } from '../domain/templates';
import type { BankQuestion, DraftProject, Paper, Profile, Question, QuestionSet, School, SchoolClass, SetPage } from '../domain/types';

export interface Meta {
  key: string;
  value: unknown;
}

export class PatraDB extends Dexie {
  schools!: Table<School, string>;
  classes!: Table<SchoolClass, string>;
  papers!: Table<Paper, string>;
  questions!: Table<Question, string>;
  profiles!: Table<Profile, string>;
  meta!: Table<Meta, string>;
  draft_projects!: Table<DraftProject, string>;
  question_sets!: Table<QuestionSet, string>;
  bank_questions!: Table<BankQuestion, string>;
  /** local only: never synced */
  set_pages!: Table<SetPage, string>;

  constructor(name = 'patra') {
    super(name);
    this.version(1).stores({
      schools: 'id, dirty',
      classes: 'id, school_id, dirty',
      papers: 'id, school_id, class_id, dirty',
      questions: 'id, paper_id, dirty',
      profiles: 'id, dirty',
      meta: 'key',
    });
    this.version(2).stores({
      draft_projects: 'id, class_id, dirty',
      question_sets: 'id, draft_project_id, class_id, dirty',
      bank_questions: 'id, set_id, class_id, dirty',
      set_pages: 'id, set_id',
    }).upgrade(async (tx) => {
      // 1.2.0 counts a matching question's marks by its left-hand words only. Papers made before
      // have the old total stored: fix it, and let sync carry the corrected rows to the server.
      const at = Date.now();
      await tx.table('questions').toCollection().modify((q: Question) => {
        if (q.template_type !== 'matching') return;
        const marks = blockMarks(q.content);
        if (marks === q.marks) return;
        q.marks = marks;
        q.updated_at = new Date(Math.max(at, Date.parse(q.updated_at) + 1)).toISOString();
        q.dirty = 1;
      });
    });
  }
}

// newest tables last: if the server hasn't been migrated yet, her papers have synced before it fails
export const SYNCED_TABLES = ['schools', 'classes', 'papers', 'questions', 'profiles', 'draft_projects', 'question_sets', 'bank_questions'] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export let db = new PatraDB();

/** Tests only: swap in a fresh database. */
export function _setDB(next: PatraDB) {
  db = next;
}
