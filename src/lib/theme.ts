// Yorug' / qorong'i mavzu. Tanlov shu brauzerda saqlanadi.
// index.html dagi kichik skript ham shu kalit va qoidani ishlatadi (sahifa oq bo'lib miltillamasligi uchun).

export type ThemeChoice = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

export function getThemeChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (value === 'light' || value === 'dark') return value
  } catch {
    // Brauzer saqlashni taqiqlagan bo'lishi mumkin: tizim mavzusi ishlatiladi
  }
  return 'system'
}

function apply(choice: ThemeChoice) {
  const dark = choice === 'dark' || (choice === 'system' && media.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121214' : '#f7f7f5')
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, choice)
  } catch {
    // Saqlanmasa ham shu sahifada ishlaydi
  }
  apply(choice)
}

/** Ilova ochilganda bir marta chaqiriladi: tizim mavzusi o'zgarsa, "Tizim" tanlovi unga ergashadi */
export function initTheme() {
  apply(getThemeChoice())
  media.addEventListener('change', () => apply(getThemeChoice()))
}
