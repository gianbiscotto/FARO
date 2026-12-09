<script setup>
import { ref } from 'vue'
import { resendVerification } from '@/api/auth.js'
import { emailError } from '@/validators.js'

// AC-US01-05: richiesta di un nuovo link di verifica.
// La risposta del server è sempre generica (anti-enumerazione), quindi mostriamo il suo messaggio.
const props = defineProps({ email: { type: String, default: '' } })

const email = ref(props.email)
const message = ref('')
const errorMessage = ref('')
const loading = ref(false)

async function resend() {
  message.value = ''
  errorMessage.value = emailError(email.value)
  if (errorMessage.value) return

  loading.value = true
  const res = await resendVerification(email.value)
  loading.value = false

  if (res.ok) message.value = res.message
  else errorMessage.value = res.error.message
}
</script>

<template>
  <form class="resend" novalidate @submit.prevent="resend">
    <label for="resend-email">Email usata per la registrazione</label>
    <input id="resend-email" v-model="email" type="email" autocomplete="email" />
    <button class="button-secondary" type="submit" :disabled="loading">
      {{ loading ? 'Invio…' : 'Invia di nuovo il link' }}
    </button>
    <p v-if="message" class="status-ok" role="status">{{ message }}</p>
    <p v-if="errorMessage" class="status-error" role="alert">{{ errorMessage }}</p>
  </form>
</template>
