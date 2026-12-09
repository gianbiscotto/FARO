// Stesse regole del backend (AC-US01-02): il controllo qui serve solo a dare
// un messaggio immediato all'utente, la validazione vera resta sul server.

const NICKNAME_RE = /^[A-Za-z0-9_-]{3,30}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SPECIAL_RE = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/

export function nicknameError(nickname) {
  if (!NICKNAME_RE.test(nickname)) {
    return 'Da 3 a 30 caratteri: lettere, numeri, trattino o underscore.'
  }
  return ''
}

export function emailError(email) {
  if (!EMAIL_RE.test(email)) return 'Inserisci un indirizzo email valido.'
  return ''
}

export function passwordError(password) {
  const ok = password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    SPECIAL_RE.test(password)
  if (!ok) {
    return 'Almeno 8 caratteri, con una maiuscola, una minuscola, un numero e un simbolo.'
  }
  return ''
}
