// Modalità alta accessibilità (RNF9): contrasto massimo, testo ingrandito, niente animazioni.
// Mette la classe "a11y" su <html>; le regole sono in assets/accessibility.css.
// Se l'utente non ha mai scelto, si attiva da sola quando il sistema chiede "contrasto elevato".
import { ref } from 'vue'

function load() {
  try { return localStorage.getItem('faro_a11y') } catch (e) { return null }
}
function save(value) {
  try { localStorage.setItem('faro_a11y', value) } catch (e) { /* browser senza localStorage */ }
}

const saved = load()
const systemWantsContrast = window.matchMedia('(prefers-contrast: more)').matches

export const a11yOn = ref(saved === '1' || (saved === null && systemWantsContrast))
document.documentElement.classList.toggle('a11y', a11yOn.value)

export function toggleA11y() {
  a11yOn.value = !a11yOn.value
  document.documentElement.classList.toggle('a11y', a11yOn.value)
  save(a11yOn.value ? '1' : '0')
}
