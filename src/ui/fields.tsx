/** Text and number inputs. Text inputs can transliterate Roman typing into Nepali (बिटा). */
import { useEffect, useId, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { num, t } from '../core/lib/i18n';
import { parseNum } from '../core/lib/nepali';
import { romanDefault } from '../core/lib/prefs';
import { convertOnType, convertTail, remember, suggest, wordBefore } from '../features/translit/utils/suggest';

type Element = HTMLInputElement & HTMLTextAreaElement;

interface TextFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  /** accessible name when there is no visible label */
  name?: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  inputRef?: MutableRefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  onSelectRange?: (start: number, end: number) => void;
  after?: ReactNode;
}

/** Keeps the chips just above the on-screen keyboard. */
function useKeyboardGap(active: boolean): number {
  const [gap, setGap] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const measure = () => setGap(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    measure();
    vv.addEventListener('resize', measure);
    vv.addEventListener('scroll', measure);
    return () => {
      vv.removeEventListener('resize', measure);
      vv.removeEventListener('scroll', measure);
    };
  }, [active]);
  return gap;
}

export function TextField({ value, onChange, label, name, placeholder, multiline, rows = 3, inputRef, onSelectRange, after }: TextFieldProps) {
  const id = useId();
  const [roman, setRoman] = useState(romanDefault);
  const [word, setWord] = useState('');
  const own = useRef<Element | null>(null);
  const caretTo = useRef<number | null>(null);
  /** she typed Roman letters that are still waiting to be converted */
  const pending = useRef(false);
  const gap = useKeyboardGap(!!word);

  useLayoutEffect(() => {
    if (caretTo.current !== null && own.current) own.current.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  });

  const attach = (el: Element | null) => {
    own.current = el;
    if (inputRef) inputRef.current = el;
  };

  const typed = (el: Element) => {
    const caret = el.selectionStart ?? el.value.length;
    if (!roman) return onChange(el.value);
    const r = convertOnType(value, el.value, caret);
    if (r.value !== el.value) caretTo.current = r.caret;
    const current = wordBefore(r.value, r.caret);
    pending.current = !!current;
    setWord(current);
    onChange(r.value);
  };

  const finish = () => {
    if (roman && pending.current) onChange(convertTail(own.current?.value ?? value));
    pending.current = false;
    setWord('');
  };

  const pick = (choice: string) => {
    const el = own.current;
    if (!el) return;
    const caret = el.selectionStart ?? el.value.length;
    const start = caret - word.length;
    remember(word, choice);
    const next = `${el.value.slice(0, start)}${choice} ${el.value.slice(caret).replace(/^ /, '')}`;
    caretTo.current = start + choice.length + 1;
    pending.current = false;
    setWord('');
    onChange(next);
  };

  const props = {
    id,
    ref: attach,
    value,
    placeholder,
    className: 'field pr-12',
    'aria-label': label ? undefined : (name ?? placeholder),
    // the keyboard must not "correct" Roman Nepali into English words
    autoCapitalize: roman ? 'none' : 'sentences',
    autoCorrect: roman ? 'off' : 'on',
    spellCheck: false,
    onChange: (e: { target: EventTarget }) => typed(e.target as Element),
    onBlur: finish,
    onSelect: (e: { target: EventTarget }) => {
      const el = e.target as Element;
      onSelectRange?.(el.selectionStart ?? 0, el.selectionEnd ?? 0);
    },
  };

  return (
    <div>
      {label && (
        <label htmlFor={id} className="mb-1 block font-semibold">
          {label}
        </label>
      )}
      <div className="relative">
        {multiline ? <textarea {...props} rows={rows} /> : <input {...props} type="text" enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />}
        <button
          type="button"
          aria-pressed={roman}
          aria-label={t('रोमन → नेपाली')}
          title={t('रोमन → नेपाली')}
          className={`absolute right-1.5 top-1.5 h-9 min-w-[36px] rounded-lg px-1 text-sm font-bold ${roman ? 'bg-accent text-on-accent' : 'bg-surface-2 text-ink-2'}`}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            pending.current = false;
            setWord('');
            setRoman(!roman);
          }}
        >
          {roman ? 'रो' : 'A'}
        </button>
      </div>
      {after}
      {roman &&
        word &&
        createPortal(
          <div className="no-print fixed inset-x-0 z-[55] flex gap-2 overflow-x-auto border-t border-line bg-surface-2 p-2" style={{ bottom: gap }} role="listbox" aria-label={t('शब्द सुझाव')}>
            {[...suggest(word), word].map((s, i) => (
              <button key={s} type="button" role="option" aria-selected={i === 0} className={`chip shrink-0 ${i === 0 ? 'chip-on' : ''}`} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(s)}>
                {s}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Shows Devanagari digits and accepts either kind. */
export function NumberField({ value, onChange, label, name, placeholder, className = '' }: { value: number | null; onChange: (v: number | null) => void; label?: string; name?: string; placeholder?: string; className?: string }) {
  const id = useId();
  const [text, setText] = useState(num(value));
  useEffect(() => {
    // follow outside changes without fighting what is being typed ("२." stays)
    setText((typed) => (parseNum(typed) === value ? typed : num(value)));
  }, [value]);
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block font-semibold">
          {label}
        </label>
      )}
      <input
        id={id}
        className="field"
        type="text"
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        aria-label={label ? undefined : name}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const next = num(e.target.value.replace(/[^0-9०-९.]/g, ''));
          setText(next);
          onChange(parseNum(next));
        }}
      />
    </div>
  );
}
