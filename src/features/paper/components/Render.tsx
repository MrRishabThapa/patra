/**
 * The one renderer for a question. The template picker, the question cards, the editor preview
 * and the printed page all use it, so what she sees is what prints.
 */
import { Fragment, type ReactNode } from 'react';
import { seededShuffle } from '../../../core/domain/shuffle';
import { BLANK, isEmptyBlock } from '../../../core/domain/templates';
import type { Block, Content, SubQuestion } from '../../../core/domain/types';
import { segments } from '../../../core/domain/underline';
import { kaLabel, nep } from '../../../core/lib/nepali';
import { marksLabel, unequalMarks } from '../utils/marks';

const VOWELS = ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः'];
const has = (s: string) => s.trim() !== '';

/** User text as printed: Devanagari digits, and ▁ runs drawn as blank lines. */
function printed(text: string): ReactNode {
  const parts = nep(text).split(BLANK);
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <span className="q-blank" />}
      {part}
    </Fragment>
  ));
}

function Item({ label, children, marks }: { label?: string; children: ReactNode; marks?: number | null }) {
  return (
    <div className="q-item">
      {label && <span className="q-label">({label})</span>}
      <div className="q-text" style={{ flex: 1 }}>
        {children}
      </div>
      {marks ? <span className="q-marks">[{nep(marks)}]</span> : null}
    </div>
  );
}

const Options = ({ options }: { options: string[] }) => (
  <div className="q-options">
    {options.filter(has).map((o, i) => (
      <div key={i}>
        ({kaLabel(i)}) {printed(o)}
      </div>
    ))}
  </div>
);

function Subs({ subs }: { subs: SubQuestion[] }) {
  const filled = subs.filter((s) => has(s.text));
  const show = unequalMarks(filled.map((s) => s.marks));
  return (
    <>
      {filled.map((s, i) => (
        <Item key={s.id} label={kaLabel(i)} marks={show ? s.marks : null}>
          {printed(s.text)}
          {s.kind === 'tf' && ' (ठिक / बेठिक)'}
          {s.kind === 'mcq' && <Options options={s.options} />}
        </Item>
      ))}
    </>
  );
}

function Body({ b }: { b: Block }): ReactNode {
  switch (b.type) {
    case 'matching': {
      const rows = b.data.pairs.filter((p) => has(p.a) || has(p.b));
      if (!rows.length) return null;
      const right = b.data.shuffle ? seededShuffle(rows.map((r) => r.b), rows.map((r) => r.id).join()) : rows.map((r) => r.b);
      return (
        <table className="q-table">
          <thead>
            <tr>
              <th>समूह ‘क’</th>
              <th>समूह ‘ख’</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>
                  {has(r.a) && <>({kaLabel(i)}) {printed(r.a)}</>}
                </td>
                <td>
                  ({VOWELS[i] ?? nep(i + 1)}) {printed(right[i])}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    case 'blanks':
      return (
        <>
          {b.data.bank.some(has) && (
            <div className="q-bank">
              {b.data.bank.filter(has).map((w, i) => (
                <span key={i}>{nep(w)}</span>
              ))}
            </div>
          )}
          {b.data.mode === 'passage' ? (
            <div className="q-passage">{printed(b.data.passage)}</div>
          ) : (
            b.data.sentences.filter((s) => has(s.text)).map((s, i) => (
              <Item key={s.id} label={kaLabel(i)}>
                {printed(s.text)}
              </Item>
            ))
          )}
        </>
      );
    case 'passage':
    case 'poem':
      return (
        <>
          {has(b.data.passage) && <div className={b.type === 'poem' ? 'q-poem' : 'q-passage'}>{printed(b.data.passage)}</div>}
          <Subs subs={b.data.subs} />
        </>
      );
    case 'mcq': {
      const items = b.data.items.filter((i) => has(i.text) || i.options.some(has));
      return items.map((q, i) => (
        <Item key={q.id} label={items.length > 1 ? nep(i + 1) : undefined}>
          {printed(q.text)}
          <Options options={q.options} />
        </Item>
      ));
    }
    case 'truefalse':
      return b.data.items.filter((i) => has(i.text)).map((s, i) => (
        <Item key={s.id} label={kaLabel(i)}>
          {printed(s.text)}
        </Item>
      ));
    case 'correction':
      return b.data.mode === 'choose'
        ? b.data.sets.filter((s) => s.options.some(has)).map((s, i) => (
            <Item key={s.id} label={kaLabel(i)}>
              {nep(s.options.filter(has).join('  /  '))}
            </Item>
          ))
        : b.data.items.filter((i) => has(i.text)).map((s, i) => (
            <Item key={s.id} label={kaLabel(i)}>
              {printed(s.text)}
            </Item>
          ));
    case 'identify':
      return (
        has(b.data.text) && (
          <div className="q-passage">
            {segments(b.data.text, b.data.underlines).map((s, i) => (s.u ? <u key={i}>{nep(s.text)}</u> : <Fragment key={i}>{printed(s.text)}</Fragment>))}
          </div>
        )
      );
    case 'transform':
      return (
        <>
          {has(b.data.passage) && <div className="q-passage">{printed(b.data.passage)}</div>}
          {b.data.items.filter((i) => has(i.text)).map((s, i) => (
            <Item key={s.id} label={kaLabel(i)}>
              {printed(s.text)}
              {has(s.hint) && ` (${nep(s.hint.replace(/^\(|\)$/g, ''))})`}
            </Item>
          ))}
        </>
      );
    case 'short': {
      const items = b.data.items.filter((i) => has(i.text));
      const show = unequalMarks(items.map((i) => i.marks));
      return items.map((s, i) => (
        <Item key={s.id} label={kaLabel(i)} marks={show ? s.marks : null}>
          {printed(s.text)}
        </Item>
      ));
    }
    case 'long':
      return has(b.data.text) && <div className="q-text">{printed(b.data.text)}</div>;
    case 'writing': {
      const topics = b.data.topics.filter((t) => has(t.text));
      const points = b.data.kind === 'biography' || b.data.kind === 'news';
      return (
        <>
          {has(b.data.prompt) && <div className={b.data.kind === 'explain' ? 'q-poem' : 'q-text'}>{printed(b.data.prompt)}</div>}
          {has(b.data.passage) && <div className="q-passage">{printed(b.data.passage)}</div>}
          {points ? (
            topics.length > 0 && <div className="q-text">{topics.map((t) => nep(t.text)).join(', ')}</div>
          ) : (
            topics.map((t, i) => (
              <Item key={t.id} label={topics.length > 1 ? kaLabel(i) : undefined}>
                {printed(t.text)}
              </Item>
            ))
          )}
          {b.data.words ? <div className="q-text">(शब्दसीमा: {nep(b.data.words)} शब्द)</div> : null}
        </>
      );
    }
    case 'custom':
      return (
        <>
          {has(b.data.title) && <div className="q-instruction">{printed(b.data.title)}</div>}
          {has(b.data.body) && <div className="q-text">{printed(b.data.body)}</div>}
        </>
      );
  }
}

function Part({ b, marks }: { b: Block; marks: string }) {
  return (
    <>
      <div className="q-line">
        <div className="q-instruction">{nep(b.instruction)}</div>
        {marks && <div className="q-marks">{marks}</div>}
      </div>
      <Body b={b} />
    </>
  );
}

export function QuestionView({ content, number }: { content: Content; number: number }) {
  const marks = marksLabel(content);
  const alt = content.alt && !isEmptyBlock(content.alt) ? content.alt : null;
  const altMarks = alt ? marksLabel(alt) : '';
  return (
    <div className="q" lang="ne">
      <div className="q-no">{nep(number)}.</div>
      <div className="q-body">
        <Part b={content} marks={marks} />
        {alt && (
          <>
            <div className="q-or">अथवा</div>
            <Part b={alt} marks={altMarks === marks ? '' : altMarks} />
          </>
        )}
      </div>
    </div>
  );
}
