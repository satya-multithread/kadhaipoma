import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TA } from '@/constants/strings.ta';
import { setEngineLanguage } from '@/services/horoscope';

/**
 * The app's language: English or Tamil (founder, 2026-12-06). Many parents read Tamil more easily than English.
 *
 * Screens wrap their text in `t()`, using the English text as the key: `t('Send interest')`, or with values,
 * `t('Matches for {name}', { name })`. Tamil comes from `constants/strings.ta.ts`; anything not translated yet
 * falls back to English, so a missing line never breaks a screen. The bot's questions have their own Tamil
 * wording in `services/onboardingScript.ts` because the sentence changes with who is answering.
 *
 * Mock mode keeps the choice in memory. Phase 5: save it on the device (and on the account) so it survives a
 * restart, and send SMS/notifications in the same language.
 */
export type Lang = 'en' | 'ta';

export type Translate = (en: string, vars?: Record<string, string | number>) => string;

export function translate(lang: Lang, en: string, vars?: Record<string, string | number>): string {
  let out = lang === 'ta' ? (TA[en] ?? en) : en;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Translate;
  /**
   * The language of horoscope charts, porutham and reports, apart from the app's (founder, 2026-12-11): Tamil by
   * default, because families are more at ease reading a jathagam in Tamil; English is a switch away.
   */
  horoscopeLang: Lang;
  setHoroscopeLang: (lang: Lang) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>('en');
  const [horoscopeLang, setHoroscopeLang] = useState<Lang>('ta');
  // Every horoscope engine call carries the horoscope language (services/horoscope.ts).
  useEffect(() => setEngineLanguage(horoscopeLang), [horoscopeLang]);
  const t = useCallback<Translate>((en, vars) => translate(lang, en, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t, horoscopeLang, setHoroscopeLang }), [lang, t, horoscopeLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
}

/** Shorthand for screens that only need `t`. */
export function useT(): Translate {
  return useLanguage().t;
}

/** For horoscope screens: their language (Tamil by default) and a `t` in that language. */
export function useHoroscopeLanguage() {
  const { horoscopeLang, setHoroscopeLang } = useLanguage();
  const t = useCallback<Translate>((en, vars) => translate(horoscopeLang, en, vars), [horoscopeLang]);
  return { lang: horoscopeLang, setLang: setHoroscopeLang, t };
}
