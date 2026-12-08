import Dexie, { type Table } from 'dexie';
import type { Paper, Profile, Question, School, SchoolClass } from '../domain/types';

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
  }
}

export const SYNCED_TABLES = ['schools', 'classes', 'papers', 'questions', 'profiles'] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export let db = new PatraDB();

/** Tests only: swap in a fresh database. */
export function _setDB(next: PatraDB) {
  db = next;
}
