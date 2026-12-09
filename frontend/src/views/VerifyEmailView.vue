<script setup>
import { ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { verifyEmail } from '@/api/auth.js'
import ResendVerification from '@/components/ResendVerification.vue'

// Il link nell'email porta qui: /auth/verify?token=...
// Spec §6 punto 4: la verifica parte solo quando l'utente preme il pulsante,
// così gli scanner dei client di posta che aprono il link non consumano il token.
const route = useRoute()
const token = typeof route.query.token === 'string' ? route.query.token : ''

// stati possibili: 'ready' | 'loading' | 'done' | 'error'
const state = ref(token ? 'ready' : 'error')
const message = ref(token ? '' : 'Il link di verifica non è completo.')

async function confirm() {
  state.value = 'loading'
  const res = await verifyEmail(token)

  if (res.ok) {
    // AC-US01-04: account attivo
    state.value = 'done'
    message.value = res.message
  } else {
    // AC-US01-05: 400 INVALID_TOKEN o 410 TOKEN_EXPIRED
    state.value = 'error'
    message.value = res.error.message
  }
}
</script>

<template>
  <section class="card">
    <template v-if="state === 'ready' || state === 'loading'">
      <h1>Conferma la tua email</h1>
      <p class="muted">Premi il pulsante per attivare il tuo account Faro.</p>
      <button class="button-primary" type="button" :disabled="state === 'loading'" @click="confirm">
        {{ state === 'loading' ? 'Verifica in corso…' : 'Conferma email' }}
      </button>
    </template>

    <template v-else-if="state === 'done'">
      <h1>Account attivato</h1>
      <p class="status-ok" role="status">{{ message }}</p>
      <RouterLink class="button-primary" to="/auth/login">Vai all'accesso</RouterLink>
    </template>

    <template v-else>
      <h1>Verifica non riuscita</h1>
      <p class="status-error" role="alert">{{ message }}</p>
      <p class="muted">Inserisci la tua email per ricevere un nuovo link.</p>
      <ResendVerification />
    </template>
  </section>
</template>
