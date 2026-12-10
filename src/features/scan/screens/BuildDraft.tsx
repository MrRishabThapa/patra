/** Step 5: mix the bank into a draft paper, at random or by hand, then make the paper. */
import { Lock, LockOpen, RefreshCw, Shuffle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { defaultTarget, makePaper, saveProject } from '../../../core/db/drafts';
import { useBank, useProject } from '../../../core/db/hooks';
import { mixFull, mixShort, swapOne, totalOf } from '../../../core/domain/mix';
import { presetFor } from '../../../core/domain/presets';
import { TEMPLATE_ORDER, TEMPLATES } from '../../../core/domain/templates';
import type { BankQuestion, DraftKind, DraftMode, DraftPick, DraftProject, TemplateType } from '../../../core/domain/types';
import { num, t } from '../../../core/lib/i18n';
import { finishFlow } from '../../../core/lib/router';
import { QuestionView } from '../../paper/components/Render';
import { Choices, Header, Page } from '../../../ui/bits';
import { toast } from '../../../ui/feedback';
import { NumberField } from '../../../ui/fields';
import { setName } from './shared';

const KINDS: [DraftKind, string][] = [['full', 'पूर्ण परीक्षा'], ['short', 'मासिक / छोटो परीक्षा'], ['custom', 'आफ्नै']];
const MODES: [DraftMode, string][] = [['random', '🎲 अनियमित मिलाउनुहोस्'], ['manual', '✅ आफैँ छान्नुहोस्']];

function Preview({ q, number, open, onToggle }: { q: BankQuestion; number: number; open: boolean; onToggle: () => void }) {
  return (
    <button className={`block w-full overflow-hidden rounded-lg border border-line bg-white px-2 pb-2 text-left ${open ? '' : 'max-h-32'}`} onClick={onToggle} aria-expanded={open}>
      <div className="paper pointer-events-none" style={{ fontSize: '10.5pt' }}>
        <QuestionView content={q.content} number={number} />
      </div>
    </button>
  );
}

export function BuildDraft({ projectId }: { projectId: string }) {
  const data = useProject(projectId);
  const bank = useBank(data?.project.class_id);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [bySet, setBySet] = useState<string>('');
  const [byType, setByType] = useState<TemplateType | ''>('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const byId = useMemo(() => new Map((bank?.questions ?? []).map((q) => [q.id, q])), [bank]);
  if (data === undefined || bank === undefined) return null;
  if (data === null) return <Header title={t('ड्राफ्ट भेटिएन')} back="/drafts" />;
  const { project, klass } = data;
  const questions = bank.questions;
  const setNo = (q: BankQuestion) => bank.setNo.get(q.set_id);

  // a question deleted since it was picked simply drops out
  const picks = project.picks.filter((p) => byId.has(p.id));
  const picked = picks.map((p) => byId.get(p.id)!);
  const lockedIds = new Set(picks.filter((p) => p.locked).map((p) => p.id));
  const total = totalOf(picked);
  const target = project.target_marks;
  const match = target !== null && total === target;
  const full = project.kind === 'full';

  const save = (changes: Partial<DraftProject>) => saveProject(projectId, changes);
  const setPicks = (next: DraftPick[]) => save({ picks: next });
  const toPicks = (list: BankQuestion[]): DraftPick[] => list.map((q) => ({ id: q.id, locked: lockedIds.has(q.id) }));

  const chooseKind = (kind: DraftKind) => void save({ kind, target_marks: defaultTarget(kind, klass?.grade), picks: [] });
  const chooseMode = (mode: DraftMode) => {
    setNote('');
    void save({ mode });
  };

  const noMarks = questions.filter((q) => !q.marks).length;
  const preset = presetFor(klass?.grade);
  const slotsFound = new Set(questions.map((q) => q.slot_number ?? `x${q.id}`)).size;

  const shuffle = () => {
    setNote('');
    const locked = picked.filter((q) => lockedIds.has(q.id));
    if (full) {
      const mix = mixFull(questions, target, locked);
      void setPicks(toPicks(mix.picks));
      if (!mix.exact) setNote(t('ठीक {n} अङ्क पुर्‍याउन सकिएन; अहिले {total} अङ्क छ।', { n: num(target ?? 0), total: num(mix.total) }));
      return;
    }
    if (!target) return setNote(t('पहिले जम्मा अङ्क लेख्नुहोस्।'));
    const mix = mixShort(questions, target, locked);
    if (mix.picks) return void setPicks(toPicks(mix.picks));
    const near = [mix.below, mix.above].filter((n): n is number => n !== null).map((n) => num(n));
    setNote(near.length ? t('ठीक {n} अङ्क मिल्दैन। नजिकको: {near}', { n: num(target), near: near.join(' / ') }) : t('यी प्रश्नबाट {n} अङ्क बन्दैन। अझै सेट थप्नुहोस्।', { n: num(target) }));
  };

  const swap = (id: string) => {
    const other = swapOne(questions, picked, id, !full);
    if (!other) return toast(t('अर्को विकल्प छैन।'));
    void setPicks(picks.map((p) => (p.id === id ? { id: other.id, locked: false } : p)));
  };
  const lock = (id: string) => void setPicks(picks.map((p) => (p.id === id ? { ...p, locked: !p.locked } : p)));

  /* hand-picking */
  const visible = questions.filter((q) => (!bySet || q.set_id === bySet) && (!byType || q.template_type === byType));
  const chosen = new Set(picks.map((p) => p.id));
  const toggle = (id: string) => void setPicks(chosen.has(id) ? picks.filter((p) => p.id !== id) : [...picks, { id, locked: false }]);
  const allOn = visible.length > 0 && visible.every((q) => chosen.has(q.id));
  const selectAll = () => void setPicks(allOn ? picks.filter((p) => !visible.some((q) => q.id === p.id)) : [...picks, ...visible.filter((q) => !chosen.has(q.id)).map((q) => ({ id: q.id, locked: false }))]);
  const groups = [...new Set(visible.map((q) => q.slot_number))];
  const sets = [...new Set(questions.map((q) => q.set_id))].sort((a, b) => (bank.setNo.get(a) ?? 0) - (bank.setNo.get(b) ?? 0));
  const types = TEMPLATE_ORDER.filter((k) => questions.some((q) => q.template_type === k));
  const ordered = [...picked].sort((a, b) => (a.slot_number ?? 999) - (b.slot_number ?? 999));

  const make = async () => {
    if (busy || !picked.length) return;
    setBusy(true);
    const paper = await makePaper(project, ordered, target ?? total);
    finishFlow(`/paper/${paper.id}`);
  };

  const toggleOpen = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <>
      <Header title={t('ड्राफ्ट बनाउनुहोस्')} back={`/draft/${projectId}`} />
      <Page className="space-y-4 pb-48">
        <Choices<DraftKind> label={t('परीक्षाको प्रकार')} value={project.kind} onChange={chooseKind} options={KINDS.map(([k, v]) => [k, t(v)])} />
        <NumberField label={t('जम्मा अङ्क')} value={target} onChange={(n) => void save({ target_marks: n })} />
        <Choices<DraftMode> label={t('कसरी मिलाउने?')} value={project.mode} onChange={chooseMode} options={MODES.map(([k, v]) => [k, t(v)])} />
        {full && preset && slotsFound < preset.questions.length && (
          <p className="text-ink-2">{t('ढाँचामा {want} प्रश्न नम्बर छन्, सेटहरूमा {have} मात्र भेटिए।', { want: num(preset.questions.length), have: num(slotsFound) })}</p>
        )}
        {!full && noMarks > 0 && <p className="text-ink-2">{t('{n} प्रश्नमा अङ्क छैन; तिनलाई छोटो परीक्षामा मिलाइँदैन।', { n: num(noMarks) })}</p>}

        {project.mode === 'random' ? (
          <>
            <button className="btn-primary min-h-[56px] w-full text-lg" onClick={shuffle}>
              <Shuffle size={22} /> {picked.length ? t('फेरि मिलाउनुहोस्') : t('मिलाउनुहोस्')}
            </button>
            {note && (
              <p className="rounded-ctl bg-amber-soft p-3 text-amber" role="status">
                {note}
              </p>
            )}
            {ordered.map((q, i) => (
              <article key={q.id} className="card space-y-2 p-3" data-testid="picked">
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <span className="font-bold">{t('प्रश्न {n}', { n: num(i + 1) })}</span>
                    <span className="text-ink-2">
                      {' '}
                      · {setName(setNo(q))} · {t(TEMPLATES[q.template_type].name)} · {q.marks ? t('{n} अङ्क', { n: num(q.marks) }) : t('अङ्क छैन')}
                    </span>
                  </div>
                  <button className="iconbtn" aria-label={t('प्रश्न {n} बदल्नुहोस्', { n: num(i + 1) })} onClick={() => swap(q.id)}>
                    <RefreshCw size={20} />
                  </button>
                  <button className={`iconbtn ${lockedIds.has(q.id) ? 'text-accent' : ''}`} aria-pressed={lockedIds.has(q.id)} aria-label={t('प्रश्न {n} लक गर्नुहोस्', { n: num(i + 1) })} onClick={() => lock(q.id)}>
                    {lockedIds.has(q.id) ? <Lock size={20} /> : <LockOpen size={20} />}
                  </button>
                </div>
                <Preview q={q} number={i + 1} open={expanded.has(q.id)} onToggle={() => toggleOpen(q.id)} />
              </article>
            ))}
          </>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label={t('सेट')}>
                {[['', t('सबै सेट')], ...sets.map((id) => [id, setName(bank.setNo.get(id))])].map(([id, label]) => (
                  <button key={id} role="radio" aria-checked={bySet === id} className={`chip shrink-0 ${bySet === id ? 'chip-on' : ''}`} onClick={() => setBySet(id)}>
                    {label}
                  </button>
                ))}
              </div>
              <select className="field" aria-label={t('प्रश्नको प्रकार')} value={byType} onChange={(e) => setByType(e.target.value as TemplateType | '')}>
                <option value="">{t('सबै प्रकार')}</option>
                {types.map((k) => (
                  <option key={k} value={k}>
                    {t(TEMPLATES[k].name)}
                  </option>
                ))}
              </select>
              <button className="btn-soft w-full" onClick={selectAll}>
                {allOn ? t('सबै हटाउनुहोस्') : t('सबै छान्नुहोस्')}
              </button>
            </div>
            {groups.map((slot) => (
              <section key={slot ?? 'x'} className="space-y-2">
                <h3 className="font-bold">{slot ? t('प्रश्न नम्बर {n}', { n: num(slot) }) : t('नम्बर नभएका')}</h3>
                {visible
                  .filter((q) => q.slot_number === slot)
                  .map((q) => (
                    <div key={q.id} className="card space-y-2 p-3">
                      <label className="flex min-h-[44px] items-center gap-3">
                        <input type="checkbox" className="h-6 w-6 shrink-0 accent-[var(--accent)]" checked={chosen.has(q.id)} onChange={() => toggle(q.id)} />
                        <span className="min-w-0 flex-1">
                          {setName(setNo(q))} · {t(TEMPLATES[q.template_type].name)} · {q.marks ? t('{n} अङ्क', { n: num(q.marks) }) : t('अङ्क छैन')}
                        </span>
                      </label>
                      <Preview q={q} number={q.slot_number ?? 0} open={expanded.has(q.id)} onToggle={() => toggleOpen(q.id)} />
                    </div>
                  ))}
              </section>
            ))}
            {visible.length === 0 && <p className="text-center text-ink-2">{t('यो छनोटमा कुनै प्रश्न छैन।')}</p>}
          </>
        )}
      </Page>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className={`px-4 py-2 text-center text-lg font-bold ${match ? 'bg-accent text-on-accent' : 'bg-amber-soft text-amber'}`} role="status" data-testid="marks">
          {t('अङ्क')}: {num(total)} / {target === null ? '—' : num(target)}
        </div>
        <div className="mx-auto max-w-xl p-3">
          <button className="btn-primary w-full" disabled={!picked.length || busy} onClick={() => void make()}>
            {t('प्रश्नपत्र बनाउनुहोस्')}
          </button>
        </div>
      </div>
    </>
  );
}
