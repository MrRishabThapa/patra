/**
 * State that saves itself: shortly after each change, and at once when the screen closes or the
 * app goes to the background. Nothing is written until she changes something.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export function useAutosave<T>(initial: T, save: (value: T) => unknown, delay = 350) {
  const [value, setValue] = useState(initial);
  const latest = useRef(initial);
  const saver = useRef(save);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  saver.current = save;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    try {
      await saver.current(latest.current);
    } catch (e) {
      dirty.current = true;
      throw e;
    }
  }, []);

  const change = useCallback(
    (next: T | ((current: T) => T)) => {
      latest.current = typeof next === 'function' ? (next as (c: T) => T)(latest.current) : next;
      dirty.current = true;
      setValue(latest.current);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    },
    [delay, flush],
  );

  useEffect(() => {
    const now = () => void flush();
    window.addEventListener('pagehide', now);
    document.addEventListener('visibilitychange', now);
    return () => {
      window.removeEventListener('pagehide', now);
      document.removeEventListener('visibilitychange', now);
      now();
    };
  }, [flush]);

  /** Saves even if nothing changed (the "सुरक्षित गर्नुहोस्" button). */
  const saveNow = useCallback(async () => {
    dirty.current = true;
    await flush();
  }, [flush]);

  return [value, change, saveNow] as const;
}
