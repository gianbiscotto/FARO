<script setup>
import { ref, reactive, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { register } from '@/api/auth.js'
import { nicknameError, emailError, passwordError } from '@/validators.js'
import { t, errorKey } from '@/i18n'
import GoogleButton from '@/components/GoogleButton.vue'
import ResendVerification from '@/components/ResendVerification.vue'

const nickname = ref('')
const email = ref('')
const password = ref('')
const password2 = ref('')
const consent = ref(false)
const showPassword = ref(false)

// Gli errori sono salvati come chiavi di traduzione: se l'utente cambia lingua, cambiano anche loro
const fieldErrors = reactive({ nickname: '', email: '', password: '', password2: '', consent: '' })
const errorMsgKey = ref('')      // errore generale (409, 429, rete…)
const loading = ref(false)
const registeredEmail = ref('')  // valorizzata dopo il 201: mostra il messaggio "controlla la posta"
const showResend = ref(false)

// Come in GallSimbo c'è un solo riquadro di errore (così la pagina non si allunga):
// mostra il primo campo sbagliato, altrimenti l'errore arrivato dal server.
const shownError = computed(() => Object.values(fieldErrors).find(e => e) || errorMsgKey.value)

// Per gli errori 400 il server indica il campo sbagliato: mostriamo il nostro messaggio tradotto
const FIELD_KEYS = { nickname: 'reg.errNick', email: 'reg.errEmail', password: 'reg.errPass' }

// AC-US01-02: controllo dei formati prima di chiamare il server
function validate() {
  fieldErrors.nickname = nicknameError(nickname.value)
  fieldErrors.email = emailError(email.value)
  fieldErrors.password = passwordError(password.value)
  fieldErrors.password2 = password.value === password2.value ? '' : 'reg.errMatch'
  fieldErrors.consent = consent.value ? '' : 'reg.errConsent'
  return Object.values(fieldErrors).every(e => !e)
}

async function submit() {
  errorMsgKey.value = ''
  if (!validate()) return

  loading.value = true
  const res = await register(nickname.value.trim(), email.value.trim().toLowerCase(), password.value)
  loading.value = false

  if (res.ok) {
    // AC-US01-01: account creato in pending_verification, email inviata
    registeredEmail.value = res.data.email
    return
  }

  // 400 VALIDATION_ERROR: il server indica il campo sbagliato in error.details
  if (res.error.details) {
    for (const d of res.error.details) {
      if (FIELD_KEYS[d.field]) fieldErrors[d.field] = FIELD_KEYS[d.field]
    }
  }
  // 409 RESOURCE_ALREADY_EXISTS (AC-US01-03), 429 RATE_LIMIT_EXCEEDED, rete…
  errorMsgKey.value = errorKey(res.error)
}
</script>

<template>
  <!-- Dopo la registrazione: AC-US01-01 -->
  <section v-if="registeredEmail" class="card center glass-panel">
    <div class="icon-circle"><i class="fa-regular fa-envelope" aria-hidden="true"></i></div>
    <h1>{{ t('reg.successTitle') }}</h1>
    <p class="muted">{{ t('reg.successText', { email: registeredEmail }) }}</p>
    <button v-if="!showResend" type="button" class="link-button" @click="showResend = true">
      {{ t('reg.notArrived') }}
    </button>
    <ResendVerification v-else :email="registeredEmail" />
  </section>

  <!-- Form di registrazione -->
  <section v-else class="card glass-panel">
    <div>
      <h1>{{ t('reg.heading') }}</h1>
      <p class="muted card-sub">{{ t('reg.sub') }}</p>
    </div>

    <form novalidate @submit.prevent="submit">
      <!-- Le etichette sono lette dagli screen reader ma non occupano spazio (sr-only):
           a schermo si vede il placeholder, come in GallSimbo -->
      <label for="nickname" class="sr-only">{{ t('reg.nick') }}</label>
      <div class="field">
        <i class="fa-regular fa-user" aria-hidden="true"></i>
        <input id="nickname" v-model="nickname" class="glass-input" type="text" maxlength="30"
               autocomplete="username" :placeholder="t('reg.nick')"
               :aria-invalid="!!fieldErrors.nickname" aria-describedby="register-error" />
      </div>

      <label for="email" class="sr-only">{{ t('reg.email') }}</label>
      <div class="field">
        <i class="fa-regular fa-envelope" aria-hidden="true"></i>
        <input id="email" v-model="email" class="glass-input" type="email" autocomplete="email"
               :placeholder="t('reg.email')"
               :aria-invalid="!!fieldErrors.email" aria-describedby="register-error" />
      </div>

      <label for="password" class="sr-only">{{ t('reg.password') }}</label>
      <div class="field has-toggle">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="password" v-model="password" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
               :placeholder="t('reg.passPh')"
               :aria-invalid="!!fieldErrors.password" aria-describedby="register-error" />
        <button type="button" class="pw-toggle" @click="showPassword = !showPassword"
                :aria-pressed="showPassword" :aria-label="showPassword ? t('reg.hidePass') : t('reg.showPass')">
          <i :class="showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'" aria-hidden="true"></i>
        </button>
      </div>

      <label for="password2" class="sr-only">{{ t('reg.repeat') }}</label>
      <div class="field">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="password2" v-model="password2" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
               :placeholder="t('reg.repeat')"
               :aria-invalid="!!fieldErrors.password2" aria-describedby="register-error" />
      </div>

      <!-- Consenso (MU-Fig.2), come in GallSimbo: obbligatorio per registrarsi -->
      <label class="consent glass-panel">
        <input v-model="consent" type="checkbox" class="consent-input"
               :aria-invalid="!!fieldErrors.consent" aria-describedby="register-error" />
        <span class="consent-box"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
        <span class="consent-text">{{ t('reg.consent') }}</span>
      </label>

      <p v-if="shownError" id="register-error" class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(shownError) }}</span>
      </p>

      <button class="btn btn-blue" type="submit" :disabled="loading">
        <span class="btn-dot"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
        {{ loading ? t('reg.loading') : t('reg.submit') }}
      </button>
    </form>

    <div class="divider">{{ t('reg.or') }}</div>
    <GoogleButton label-key="reg.google" />

    <div class="card-footer">
      <span>{{ t('reg.haveAccount') }}</span>
      <RouterLink to="/auth/login" class="btn btn-outline">{{ t('reg.toLogin') }}</RouterLink>
    </div>
  </section>
</template>
