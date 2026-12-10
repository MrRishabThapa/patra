/** A tiny history router, so Android's back gesture moves back inside the app. */
import { useSyncExternalStore } from 'react';

const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const index = (): number => (history.state as { i?: number } | null)?.i ?? 0;

window.addEventListener('popstate', emit);

export function navigate(to: string, { replace = false } = {}): void {
  if (replace) history.replaceState({ i: index() }, '', to);
  else history.pushState({ i: index() + 1 }, '', to);
  emit();
  window.scrollTo(0, 0);
}

/** Back if there is somewhere to go back to, otherwise to the parent screen. */
export function goBack(parent: string): void {
  if (index() > 0) history.back();
  else navigate(parent, { replace: true });
}

/** Leaves a multi-step flow: back to the home screen, then on to `to`. */
export function finishFlow(to: string): void {
  const land = () => {
    history.replaceState({ i: 0 }, '', '/');
    navigate(to);
  };
  if (index() === 0) return land();
  window.addEventListener('popstate', land, { once: true });
  history.go(-index());
}

export const usePath = (): string =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => location.pathname + location.search,
  );
