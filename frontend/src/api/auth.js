// Chiamate al backend per l'autenticazione
//   US-01: specs/autenticazione/us-01-registrazione/spec.md, §3
//   US-02: specs/autenticazione/us-02-accesso/spec.md, §3
// Il formato della risposta { ok, status, data, message, error } è spiegato in api/http.js
import { API_URL, request as httpRequest } from './http.js'

function request(path, method, body) {
  return httpRequest('/auth' + path, method, body)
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
  return API_URL + '/auth/google'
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
