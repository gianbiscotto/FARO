<script setup>
import { ref, onMounted } from 'vue'
import { requestEmailChange } from '@/api/user.js'
import { emailError } from '@/validators.js'
import { t, errorKey } from '@/i18n'

// AC-US03-04: richiesta di cambio email (solo account con email e password).
// L'email non cambia subito: il server manda un link di conferma al NUOVO indirizzo.
const props = defineProps({ currentEmail: { type: String, required: true } })
const emit = defineEmits(['sent', 'cancel', 'expired'])

const newEmail = ref('')
const password = ref('')
const showPassword = ref(false)
const errorMsgKey = ref('')
const loading = ref(false)
const input = ref(null)

// RNF9 (tastiera): all'apertura il focus va nel primo campo
onMounted(() => input.value.focus())

function validate(email) {
  if (emailError(email)) return 'reg.errEmail'
  if (email === props.currentEmail.toLowerCase()) return 'profile.errSameEmail'
  if (!password.value.trim()) return 'profile.errNoPassword'
  return ''
}

async function submit() {
  const email = newEmail.value.trim().toLowerCase()
  errorMsgKey.value = validate(email)
  if (errorMsgKey.value) return

  loading.value = true
  const res = await requestEmailChange(email, password.value)
  loading.value = false

  if (res.ok) return emit('sent', email)
  if (res.error.code === 'UNAUTHORIZED') return emit('expired')

  password.value = ''
  switch (res.error.code) {
    case 'INVALID_CREDENTIALS': errorMsgKey.value = 'profile.errPassword'; break   // 401
    case 'RATE_LIMIT_EXCEEDED': errorMsgKey.value = 'profile.errTooMany'; break    // 429: max 3 all'ora
    case 'VALIDATION_ERROR': errorMsgKey.value = 'reg.errEmail'; break             // 400
    default: errorMsgKey.value = errorKey(res.error)                               // 409, 403, rete…
  }
}
</script>

<template>
  <!-- Esc chiude il modulo come "Annulla" -->
  <form novalidate @submit.prevent="submit" @keydown.esc="emit('cancel')">
    <label for="new-email">{{ t('profile.newEmail') }}</label>
    <div class="field">
      <i class="fa-regular fa-envelope" aria-hidden="true"></i>
      <input id="new-email" ref="input" v-model="newEmail" class="glass-input" type="email" autocomplete="email"
             inputmode="email" autocapitalize="none" spellcheck="false" :placeholder="t('reg.emailPh')"
             :aria-invalid="!!errorMsgKey" aria-describedby="email-error" />
    </div>

    <label for="email-password">{{ t('profile.currentPassword') }}</label>
    <div class="field has-toggle">
      <i class="fa-solid fa-lock" aria-hidden="true"></i>
      <input id="email-password" v-model="password" class="glass-input"
             :type="showPassword ? 'text' : 'password'" autocomplete="current-password"
             :aria-invalid="!!errorMsgKey" aria-describedby="email-error" />
      <button type="button" class="pw-toggle" @click="showPassword = !showPassword"
              :aria-pressed="showPassword" :aria-label="showPassword ? t('reg.hidePass') : t('reg.showPass')">
        <i :class="showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'" aria-hidden="true"></i>
      </button>
    </div>

    <p v-if="errorMsgKey" id="email-error" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
    </p>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" @click="emit('cancel')">{{ t('profile.cancel') }}</button>
      <button type="submit" class="btn btn-blue" :disabled="loading">
        {{ loading ? t('resend.loading') : t('profile.sendLink') }}
      </button>
    </div>
  </form>
</template>
