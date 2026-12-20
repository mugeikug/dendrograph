/** Display language of the app's own screens (Japanese / English). Strings are written
 *  side by side where they are used, as `tr('日本語', 'English')`, so neither can be
 *  forgotten when one changes. `tr` reads the current language when called: call it while
 *  rendering or handling an event, never at module level. */
export type Lang = 'ja' | 'en'

const STORAGE_KEY = 'dendrograph-lang'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'ja' || saved === 'en') return saved
  } catch {
    // Storage unavailable -- fall through to the browser's/Word's own language.
  }
  // `document` rather than `navigator`: Node has a navigator too, and tests expect Japanese.
  if (typeof document === 'undefined') return 'ja'
  return navigator.language.toLowerCase().startsWith('ja') ? 'ja' : 'en'
}

let current: Lang = initialLang()

export function getLang(): Lang {
  return current
}

/** Switches the language. `remember: false` is for a popout window that only follows
 *  the window that opened it. */
export function setLang(lang: Lang, { remember = true } = {}): void {
  current = lang
  if (!remember) return
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Not remembered, but still switched for this session.
  }
}

export function tr(ja: string, en: string): string {
  return current === 'ja' ? ja : en
}
