/** Turns the CDC JSON into empty questions. Marks stay blank until she fills the items in. */
import json from '../data/presets.json';
import { newBlock, newContent, WRITING_KINDS } from './templates';
import type { Block, Content, GroupLabel, TemplateType, WritingKind } from './types';

interface PresetQuestion {
  type: string;
  group?: string;
  kind?: string;
  instruction?: string;
  alt?: string;
  altInstruction?: string;
  data?: Record<string, unknown>;
}
interface GradePreset {
  full_marks: number;
  time: string;
  questions: PresetQuestion[];
}

const GRADES = json.grades as unknown as Record<string, GradePreset>;
export const DEFAULT_INSTRUCTIONS: string = json.defaultInstructions;

export const presetFor = (grade: number | null | undefined): GradePreset | null => (grade ? (GRADES[String(grade)] ?? null) : null);

function block(type: TemplateType, kind?: string): Block {
  const b = newBlock(type) as Block;
  if (b.type === 'writing' && kind) {
    b.data.kind = kind as WritingKind;
    b.instruction = WRITING_KINDS[kind as WritingKind].instruction;
    if (kind !== 'essay') b.data.words = null;
  }
  return b;
}

export function presetQuestions(grade: number): { group: GroupLabel | null; content: Content }[] {
  return (presetFor(grade)?.questions ?? []).map((q) => {
    const content = { ...newContent(q.type as TemplateType), ...block(q.type as TemplateType, q.kind) } as Content;
    if (q.instruction) content.instruction = q.instruction;
    if (q.data) Object.assign(content.data, q.data);
    if (q.alt) {
      const [type, kind] = q.alt.split(':');
      content.alt = block(type as TemplateType, kind);
      if (q.altInstruction) content.alt.instruction = q.altInstruction;
    }
    return { group: (q.group as GroupLabel | undefined) ?? null, content };
  });
}
