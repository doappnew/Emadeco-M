import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { EN } from './i18n-en';

export type Lang = 'fr' | 'en';
const KEY = 'emadeco.lang';

export const hasChosenLang = () => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
};
const read = (): Lang => {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
};

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** t('Texte français', { n: 3 }) : renvoie la traduction anglaise si la langue est EN et qu'elle existe, sinon le français. */
  t: (fr: string, vars?: Record<string, string | number>) => string;
}

const I18n = createContext<Ctx>({ lang: 'fr', setLang: () => undefined, t: (fr) => fr });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(read);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* ignoré */
    }
    document.documentElement.lang = l;
  }, []);
  const t = useCallback(
    (fr: string, vars?: Record<string, string | number>) => {
      let s = lang === 'en' ? (EN[fr] ?? fr) : fr;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
      return s;
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export const useT = () => useContext(I18n);
