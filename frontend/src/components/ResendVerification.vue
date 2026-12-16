<script setup>
import { ref } from 'vue'
import { resendVerification } from '@/api/auth.js'
import { emailError } from '@/validators.js'
import { t, errorKey } from '@/i18n'

// AC-US01-05: richiesta di un nuovo link di verifica.
// La risposta del server è sempre la stessa (anti-enumerazione), quindi mostriamo un messaggio generico.
const props = defineProps({ email: { type: String, default: '' } })

const email = ref(props.email)
const sent = ref(false)
const errorMsgKey = ref('')   // chiave del messaggio di errore (così cambia con la lingua)
const loading = ref(false)

async function resend() {
  sent.value = false
  errorMsgKey.value = emailError(email.value)
  if (errorMsgKey.value) return

  loading.value = true
  const res = await resendVerification(email.value.trim().toLowerCase())
  loading.value = false

  if (res.ok) sent.value = true
  else errorMsgKey.value = errorKey(res.error)
}
</script>

<template>
  <form novalidate @submit.prevent="resend">
    <label for="resend-email">{{ t('resend.label') }}</label>
    <div class="field">
      <i class="fa-regular fa-envelope" aria-hidden="true"></i>
      <input id="resend-email" v-model="email" class="glass-input" type="email" autocomplete="email"
             :aria-invalid="!!errorMsgKey" />
    </div>
    <button class="btn btn-blue" type="submit" :disabled="loading">
      <span class="btn-dot"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></span>
      {{ loading ? t('resend.loading') : t('resend.submit') }}
    </button>
    <p v-if="sent" class="alert alert-ok" role="status">
      <i class="fa-solid fa-circle-check" aria-hidden="true"></i><span>{{ t('resend.ok') }}</span>
    </p>
    <p v-if="errorMsgKey" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
    </p>
  </form>
</template>
