export type Language = 'es' | 'en'

const storageKey = 'portfolio-language'
let language: Language = 'es'
try {
  if (localStorage.getItem(storageKey) === 'en') language = 'en'
} catch {
  // The switch still works when browser storage is unavailable.
}

export function tr<T>(spanish: T, english: T): T {
  return language === 'en' ? english : spanish
}

export function toggleLanguage() {
  language = language === 'es' ? 'en' : 'es'
  try {
    localStorage.setItem(storageKey, language)
  } catch {
    // Keep the current selection for this session.
  }
  return language
}
