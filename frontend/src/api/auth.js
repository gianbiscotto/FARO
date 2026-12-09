// Chiamate al backend per US-01 (spec: specs/autenticazione/us-01-registrazione/spec.md, §3)
// Ogni funzione restituisce sempre { ok, status, data, message, error }:
//   - ok: true  -> data e message presi dalla risposta { success, message, data }
//   - ok: false -> error = { code, message, details } della risposta di errore
//   - status 0  -> server non raggiungibile

const HOST = import.meta.env.VITE_API_HOST || ''
export const API_URL = HOST + '/api/auth'

async function request(path, body) {
  let resp
  try {
    resp = await fetch(API_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body)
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

// POST /api/auth/register (AC-US01-01, 02, 03)
export function register(nickname, email, password) {
  return request('/register', { nickname, email, password })
}

// POST /api/auth/verify-email (AC-US01-04, 05)
export function verifyEmail(token) {
  return request('/verify-email', { token })
}

// POST /api/auth/resend-verification (AC-US01-05)
export function resendVerification(email) {
  return request('/resend-verification', { email })
}

// GET /api/auth/google (AC-US01-06, 07): è un redirect, non una fetch.
// Il backend porta l'utente su Google e poi lo rimanda a /app/map o a /auth/login?error=...
export function googleLoginUrl() {
  return API_URL + '/google'
}
