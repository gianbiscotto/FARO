// Chiamate al backend per l'autenticazione
//   US-01: specs/autenticazione/us-01-registrazione/spec.md, §3
//   US-02: specs/autenticazione/us-02-accesso/spec.md, §3
// Ogni funzione restituisce sempre { ok, status, data, message, error }:
//   - ok: true  -> data e message presi dalla risposta { success, message, data }
//   - ok: false -> error = { code, message, details } della risposta di errore
//   - status 0  -> server non raggiungibile
// La sessione è il cookie HTTP-only auth_token: JavaScript non lo legge mai,
// lo manda il browser da solo grazie a credentials: 'include'.

const HOST = import.meta.env.VITE_API_HOST || ''
export const API_URL = HOST + '/api/auth'

async function request(path, method = 'POST', body) {
  let resp
  try {
    resp = await fetch(API_URL + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      credentials: 'include',
      body: body ? JSON.stringify(body) : undefined
    })
  } catch (e) {
    return { ok: false, status: 0, error: { code: 'NETWORK', message: 'Server non raggiungibile. Riprova più tardi.' } }
  }

  let json = {}
  try { json = await resp.json() } catch (e) { /* risposta senza corpo JSON */ }

  if (resp.ok) {
    return { ok: true, status: resp.status, data: json.data, message: json.message }
  }
  return {
    ok: false,
    status: resp.status,
    error: json.error || { code: 'UNKNOWN', message: 'Si è verificato un errore. Riprova.' }
  }
}

// ---------- US-01 ----------

// POST /api/auth/register (AC-US01-01, 02, 03)
export function register(nickname, email, password) {
  return request('/register', 'POST', { nickname, email, password })
}

// POST /api/auth/verify-email (AC-US01-04, 05)
export function verifyEmail(token) {
  return request('/verify-email', 'POST', { token })
}

// POST /api/auth/resend-verification (AC-US01-05)
export function resendVerification(email) {
  return request('/resend-verification', 'POST', { email })
}

// GET /api/auth/google (AC-US01-06, 07, AC-US02-06): è un redirect, non una fetch.
// Il backend porta l'utente su Google e poi lo rimanda a /app/map o a /auth/login?error=...
export function googleLoginUrl() {
  return API_URL + '/google'
}

// ---------- US-02 ----------

// POST /api/auth/login (AC-US02-01 … 04, 09)
// ok -> data = { user: { id, nickname, email, role }, mustChangePassword }
export function login(email, password) {
  return request('/login', 'POST', { email, password })
}

// POST /api/auth/change-password (AC-US02-05)
export function changePassword(currentPassword, newPassword) {
  return request('/change-password', 'POST', { currentPassword, newPassword })
}

// GET /api/auth/me (AC-US02-07): chi è l'utente della sessione attuale?
// ok -> data = { user: { id, nickname, email, role, status, authProvider } }
// 401 = nessuna sessione, 403 PASSWORD_CHANGE_REQUIRED = operatore al primo accesso
export function me() {
  return request('/me', 'GET')
}

// POST /api/auth/logout (AC-US02-08)
export function logout() {
  return request('/logout', 'POST')
}
