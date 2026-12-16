// Chiamate al backend per la gestione del profilo
//   US-03: specs/gestione_account/us-03-gestione_profilo/spec.md, §3
// Il formato della risposta { ok, status, data, message, error } è spiegato in api/http.js
import { request } from './http.js'

// GET /api/user/profile (AC-US03-01)
// ok -> data = { user: { id, nickname, email, role, authProvider, preferredLanguage, createdAt, updatedAt } }
export function getProfile() {
  return request('/user/profile', 'GET')
}

// PUT /api/user/profile (AC-US03-02, 03)
// changes = { nickname } oppure { preferredLanguage }: si mandano solo i campi da cambiare
export function updateProfile(changes) {
  return request('/user/profile', 'PUT', changes)
}

// POST /api/user/email/change-request (AC-US03-04): invia il link di conferma alla nuova email
export function requestEmailChange(newEmail, currentPassword) {
  return request('/user/email/change-request', 'POST', { newEmail, currentPassword })
}

// POST /api/user/email/confirm-change (AC-US03-05): funziona anche senza essere entrati
export function confirmEmailChange(token) {
  return request('/user/email/confirm-change', 'POST', { token })
}

// DELETE /api/user/account (AC-US03-07)
// proof = { currentPassword } per gli account locali, { confirmationText: 'ELIMINA' } per Google
export function deleteAccount(proof) {
  return request('/user/account', 'DELETE', proof)
}
