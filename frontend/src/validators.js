// Stesse regole del backend (AC-US01-02): il controllo qui serve solo a dare
// un messaggio immediato all'utente, la validazione vera resta sul server.
// Ogni funzione restituisce la chiave del messaggio di errore (vedi i18n/messages.js) o '' se va bene.

const NICKNAME_RE = /^[A-Za-z0-9_-]{3,30}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SPECIAL_RE = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/

export function nicknameError(nickname) {
  return NICKNAME_RE.test(nickname) ? '' : 'reg.errNick'
}

export function emailError(email) {
  return EMAIL_RE.test(email) ? '' : 'reg.errEmail'
}

export function passwordError(password) {
  const ok = password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    SPECIAL_RE.test(password)
  return ok ? '' : 'reg.errPass'
}
