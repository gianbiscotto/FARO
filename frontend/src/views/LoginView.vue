<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { login } from '@/api/auth.js'
import { emailError } from '@/validators.js'
import { startSession, homeFor } from '@/session.js'
import { t, errorKey } from '@/i18n'
import GoogleButton from '@/components/GoogleButton.vue'
import ResendVerification from '@/components/ResendVerification.vue'

// Errori che arrivano dal redirect del backend dopo Google (/auth/login?error=...)
const GOOGLE_ERRORS = {
  oauth_failed: 'login.errOauth',
  csrf_state_mismatch: 'login.errState',
  operator_sso_not_allowed: 'login.errOperator',
  account_disabled: 'login.errDisabled'
}

const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMsgKey = ref('')       // errore del form (chiave di traduzione)
const notVerified = ref(false)    // AC-US02-02: mostra il reinvio del link di verifica

// Un solo riquadro di errore, come in registrazione: prima quello del form, poi quello di Google
const shownError = computed(() => {
  if (errorMsgKey.value) return errorMsgKey.value
  const code = route.query.error
  return code ? (GOOGLE_ERRORS[code] || 'login.errOauth') : ''
})

async function submit() {
  errorMsgKey.value = ''
  notVerified.value = false

  // Controllo veloce prima di chiamare il server (la validazione vera resta sul backend)
  if (!email.value.trim() || !password.value) {
    errorMsgKey.value = 'login.errEmpty'
    return
  }
  if (emailError(email.value.trim())) {
    errorMsgKey.value = 'reg.errEmail'
    return
  }

  loading.value = true
  const res = await login(email.value.trim().toLowerCase(), password.value)
  loading.value = false

  if (res.ok) {
    const { user, mustChangePassword } = res.data
    startSession(user, mustChangePassword)
    password.value = ''

    // AC-US02-04: operatore al primo accesso -> cambio password obbligatorio
    if (mustChangePassword) return router.replace({ name: 'change-password' })

    // Se l'utente era stato mandato qui da una pagina riservata, ci torna
    const back = route.query.redirect
    const target = typeof back === 'string' && back.startsWith('/') && !back.startsWith('//') ? back : homeFor(user)
    return router.replace(target)
  }

  // 401 INVALID_CREDENTIALS (AC-US02-03), 403 ACCOUNT_NOT_VERIFIED (AC-US02-02),
  // 403 ACCOUNT_DISABLED, 429 RATE_LIMIT_EXCEEDED (AC-US02-09), rete…
  errorMsgKey.value = res.error.code === 'RATE_LIMIT_EXCEEDED' ? 'login.errTooMany' : errorKey(res.error)
  notVerified.value = res.error.code === 'ACCOUNT_NOT_VERIFIED'
  password.value = ''
}
</script>

<template>
  <section class="card glass-panel">
    <div>
      <h1>{{ t('login.heading') }}</h1>
      <p class="muted card-sub">{{ t('login.sub') }}</p>
    </div>

    <form novalidate @submit.prevent="submit">
      <label for="login-email" class="sr-only">{{ t('reg.email') }}</label>
      <div class="field">
        <i class="fa-regular fa-envelope" aria-hidden="true"></i>
        <input id="login-email" v-model="email" class="glass-input" type="email" autocomplete="email"
               inputmode="email" autocapitalize="none" spellcheck="false"
               :placeholder="t('reg.email')"
               :aria-invalid="!!shownError" aria-describedby="login-error" />
      </div>

      <label for="login-password" class="sr-only">{{ t('reg.password') }}</label>
      <div class="field has-toggle">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="login-password" v-model="password" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="current-password"
               :placeholder="t('reg.password')"
               :aria-invalid="!!shownError" aria-describedby="login-error" />
        <button type="button" class="pw-toggle" @click="showPassword = !showPassword"
                :aria-pressed="showPassword" :aria-label="showPassword ? t('reg.hidePass') : t('reg.showPass')">
          <i :class="showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'" aria-hidden="true"></i>
        </button>
      </div>

      <p v-if="shownError" id="login-error" class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(shownError) }}</span>
      </p>

      <button class="btn btn-blue" type="submit" :disabled="loading">
        <span class="btn-dot"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
        {{ loading ? t('login.loading') : t('login.submit') }}
      </button>
    </form>

    <!-- AC-US02-02: account non ancora verificato -> si può chiedere un nuovo link -->
    <ResendVerification v-if="notVerified" :email="email.trim().toLowerCase()" />

    <div class="divider">{{ t('reg.or') }}</div>
    <GoogleButton />

    <div class="card-footer">
      <span>{{ t('login.noAccount') }}</span>
      <RouterLink to="/auth/register" class="btn btn-outline">{{ t('login.toRegister') }}</RouterLink>
    </div>
  </section>
</template>
