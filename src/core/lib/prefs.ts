/** Settings that belong to this phone: theme and whether रोमन → नेपाली starts on. */
export type ThemePref = 'light' | 'dark' | 'system';

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

export const themePref = (): ThemePref => (get('patra-theme') as ThemePref | null) ?? 'system';

export function applyTheme(): void {
  const pref = themePref();
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14181B' : '#FAF8F4');
}

export function setThemePref(pref: ThemePref): void {
  set('patra-theme', pref);
  applyTheme();
}

export const romanDefault = (): boolean => get('patra-roman') !== 'off';
export const setRomanDefault = (on: boolean): void => set('patra-roman', on ? 'on' : 'off');
