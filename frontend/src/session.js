// Stato della sessione condiviso da tutte le viste (US-02).
// Il token sta nel cookie HTTP-only auth_token, che JavaScript non può leggere:
// per sapere chi è entrato chiediamo al server con GET /api/auth/me (AC-US02-07).
//
//   session.user               -> { id, nickname, email, role, ... } oppure null (utente anonimo)
//   session.mustChangePassword -> true se l'operatore deve cambiare la password temporanea (AC-US02-04)
//   session.checked            -> true dopo la prima chiamata a /me (serve al router)
import { reactive } from 'vue'
import { me, logout as apiLogout } from '@/api/auth.js'

export const session = reactive({
  user: null,
  mustChangePassword: false,
  checked: false
})

// Chiede al server lo stato della sessione e aggiorna `session`.
export async function loadSession() {
  const res = await me()
  session.checked = true

  if (res.ok) {
    session.user = res.data.user
    session.mustChangePassword = false
  } else if (res.error.code === 'PASSWORD_CHANGE_REQUIRED') {
    // Sessione valida ma "provvisoria": l'utente può solo cambiare la password
    session.mustChangePassword = true
  } else {
    // 401: nessun cookie, cookie scaduto o revocato -> utente anonimo
    session.user = null
    session.mustChangePassword = false
  }
}

// Dopo un login riuscito: salviamo i dati che il server ha già restituito
// (niente seconda chiamata a /me).
export function startSession(user, mustChangePassword) {
  session.user = user
  session.mustChangePassword = mustChangePassword
  session.checked = true
}

// Logout (AC-US02-08): il server cancella il cookie e revoca il token.
// Anche se la chiamata fallisce dimentichiamo l'utente lato client.
export async function endSession() {
  await apiLogout()
  clearSession()
}

// Dimentica l'utente senza chiamare il server: serve quando la sessione è già chiusa
// (sessione scaduta oppure account eliminato, AC-US03-07).
export function clearSession() {
  session.user = null
  session.mustChangePassword = false
}

// Pagina di arrivo dopo l'accesso: gli operatori vanno all'area del Comune
export function homeFor(user) {
  return user && user.role === 'operator' ? '/app/admin' : '/app/map'
}
