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
  <form novalidate @submit.prevent="resend">
    <label for="resend-email">Email usata per la registrazione</label>
    <div class="field">
      <i class="fa-regular fa-envelope" aria-hidden="true"></i>
      <input id="resend-email" v-model="email" class="glass-input" type="email" autocomplete="email" />
    </div>
    <button class="btn btn-blue" type="submit" :disabled="loading">
      <span class="btn-dot"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></span>
      {{ loading ? 'Invio…' : 'Invia di nuovo il link' }}
    </button>
    <p v-if="message" class="alert alert-ok" role="status">
      <i class="fa-solid fa-circle-check" aria-hidden="true"></i><span>{{ message }}</span>
    </p>
    <p v-if="errorMessage" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ errorMessage }}</span>
    </p>
  </form>
</template>
