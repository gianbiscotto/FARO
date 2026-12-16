// Traduzione dell'interfaccia (RNF6). Niente librerie esterne:
// - `lang` è un ref reattivo: quando cambia, Vue ridisegna da solo tutti i testi;
// - `t('chiave', { nome: valore })` restituisce il testo nella lingua corrente
//   (ripiego: italiano, poi la chiave stessa);
// - la scelta resta salvata nel browser (localStorage).
import { ref } from 'vue'
import messages from './messages.js'

export const LANGS = ['it', 'en', 'de']
const DEFAULT_LANG = 'it'

function load() {
  try { return localStorage.getItem('faro_lang') } catch (e) { return null }
}
function save(value) {
  try { localStorage.setItem('faro_lang', value) } catch (e) { /* browser senza localStorage */ }
}

const saved = load()
export const lang = ref(LANGS.includes(saved) ? saved : DEFAULT_LANG)
document.documentElement.lang = lang.value

export function setLang(newLang) {
  if (!LANGS.includes(newLang)) return
  lang.value = newLang
  document.documentElement.lang = newLang   // gli screen reader pronunciano nella lingua giusta
  save(newLang)
}

export function t(key, params) {
  let text = messages[lang.value][key] ?? messages[DEFAULT_LANG][key] ?? key
  if (params) {
    text = text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? params[name] : match))
  }
  return text
}

// Trasforma una risposta di errore del backend nella chiave del messaggio da mostrare.
// Il server risponde in italiano, quindi ci basiamo sul codice (error.code), non sul testo.
export function errorKey(error) {
  switch (error.code) {
    case 'NETWORK': return 'err.network'
    case 'RESOURCE_ALREADY_EXISTS': return 'err.exists'
    case 'VALIDATION_ERROR': return 'err.invalid'
    case 'RATE_LIMIT_EXCEEDED': return 'err.tooMany'
    case 'INVALID_TOKEN': return 'err.invalidToken'
    case 'TOKEN_EXPIRED': return 'err.tokenExpired'
    // US-02 (login)
    case 'INVALID_CREDENTIALS': return 'login.errCredentials'
    case 'ACCOUNT_NOT_VERIFIED': return 'login.errNotVerified'
    case 'ACCOUNT_DISABLED': return 'login.errDisabled'
    case 'UNAUTHORIZED': return 'err.sessionExpired'
    // US-03 (profilo)
    case 'NICKNAME_ALREADY_EXISTS': return 'profile.errNickTaken'
    case 'EMAIL_ALREADY_EXISTS': return 'profile.errEmailTaken'
    case 'EMAIL_CHANGE_NOT_PERMITTED': return 'profile.errEmailNotAllowed'
    case 'OPERATION_NOT_ALLOWED': return 'profile.errDeleteNotAllowed'
    default: return 'err.generic'
  }
}
