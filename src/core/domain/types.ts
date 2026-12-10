/** Rows (mirroring supabase/schema.sql) and the typed question content stored in questions.content. */

export interface Base {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  /** local only: 1 until the row has been pushed */
  dirty: 0 | 1;
}

export interface School extends Base {
  name: string;
  address: string;
}

export interface SchoolClass extends Base {
  school_id: string;
  name: string;
  section: string;
  /** 1–12; picks the CDC pattern */
  grade: number | null;
}

export type PaperStatus = 'draft' | 'final';

export interface Paper extends Base {
  school_id: string;
  class_id: string;
  subject: string;
  exam_name: string;
  full_marks: number | null;
  pass_marks: number | null;
  time: string;
  instructions: string;
  status: PaperStatus;
}

export type GroupLabel = 'क' | 'ख' | 'ग';

export interface Question extends Base {
  paper_id: string;
  sort_order: number;
  group_label: GroupLabel | null;
  template_type: TemplateType;
  content: Content;
  /** the total of the main block (an अथवा alternative is never added) */
  marks: number | null;
}

export interface Profile extends Base {
  display_name: string;
  /** a small JPEG data URL; missing until she first sets one */
  avatar?: string | null;
}

/* ---------- drafts: scanned sets and the question bank ---------- */

export type DraftKind = 'full' | 'short' | 'custom';
export type DraftMode = 'random' | 'manual';
export interface DraftPick {
  /** a bank question */
  id: string;
  /** kept when she reshuffles */
  locked: boolean;
}

export interface DraftProject extends Base {
  school_id: string;
  class_id: string;
  title: string;
  kind: DraftKind;
  mode: DraftMode;
  target_marks: number | null;
  /** the paper she is putting together, kept so nothing is lost */
  picks: DraftPick[];
}

export type SetSource = 'qr' | 'photo' | 'pdf';
/** new: collecting pages · queued: waiting for internet · review: read, to be checked · done: in the bank */
export type SetStatus = 'new' | 'queued' | 'error' | 'review' | 'done';

export interface QuestionSet extends Base {
  draft_project_id: string;
  class_id: string;
  /** सेट १, सेट २, … counted per class */
  set_no: number;
  source: SetSource;
  status: SetStatus;
}

export interface BankQuestion extends Base {
  class_id: string;
  set_id: string;
  /** its question number in the set; questions with the same number are the same kind */
  slot_number: number | null;
  group_label: GroupLabel | null;
  template_type: TemplateType;
  content: Content;
  marks: number | null;
  /** true once she has checked it; only then can it be used in a paper */
  approved: boolean;
}

/** A page of a set. Kept only on the phone, and deleted once she approves the set. */
export interface SetPage {
  id: string;
  set_id: string;
  sort_order: number;
  kind: 'image' | 'text';
  /** a JPEG data URL, or the text fetched from a QR link */
  data: string;
}

/* ---------- question content ---------- */

export interface TextItem {
  id: string;
  text: string;
}
export type SubKind = '' | 'short' | 'tf' | 'mcq';
export interface SubQuestion extends TextItem {
  marks: number | null;
  kind: SubKind;
  options: string[];
}
export type WritingKind = 'essay' | 'letter' | 'news' | 'biography' | 'notes' | 'summary' | 'explain' | 'dialogue';
/** [start, end) character offsets into the text */
export type Range = [number, number];

export interface DataByType {
  matching: { pairs: { id: string; a: string; b: string }[]; shuffle: boolean; each: number | null };
  blanks: { bank: string[]; mode: 'sentences' | 'passage'; sentences: TextItem[]; passage: string; each: number | null };
  passage: { passage: string; subs: SubQuestion[] };
  poem: { passage: string; subs: SubQuestion[] };
  mcq: { items: (TextItem & { options: string[] })[]; each: number | null };
  truefalse: { items: TextItem[]; each: number | null };
  correction: { mode: 'rewrite' | 'choose'; items: TextItem[]; sets: { id: string; options: string[] }[]; each: number | null };
  identify: { text: string; underlines: Range[]; each: number | null };
  transform: { passage: string; items: (TextItem & { hint: string })[]; each: number | null };
  short: { items: (TextItem & { marks: number | null })[] };
  long: { text: string; marks: number | null };
  writing: { kind: WritingKind; prompt: string; topics: TextItem[]; words: number | null; passage: string; marks: number | null };
  custom: { title: string; body: string; marks: number | null };
}

export type TemplateType = keyof DataByType;

export type Block = {
  [T in TemplateType]: {
    type: T;
    instruction: string;
    /** manual total; null = add up the items */
    override: number | null;
    data: DataByType[T];
  };
}[TemplateType];

export type BlockOf<T extends TemplateType> = Extract<Block, { type: T }>;

export type Content = Block & {
  v: 1;
  /** the "अथवा" alternative */
  alt: Block | null;
};
