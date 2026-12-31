// Funzione comune a tutte le chiamate al backend (usata da api/auth.js e api/user.js).
// Restituisce sempre { ok, status, data, message, error }:
//   - ok: true  -> data e message presi dalla risposta { success, message, data }
//   - ok: false -> error = { code, message, details } della risposta di errore
//   - status 0  -> server non raggiungibile
// La sessione è il cookie HTTP-only auth_token: JavaScript non lo legge mai,
// lo manda il browser da solo grazie a credentials: 'include'.

const HOST = import.meta.env.VITE_API_HOST || ''
export const API_URL = HOST + '/api'

export async function request(path, method = 'POST', body) {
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
