<script setup>
import { ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { confirmEmailChange } from '@/api/user.js'
import { session } from '@/session.js'
import { t, errorKey } from '@/i18n'

// AC-US03-05: il link nell'email porta qui, /profile/confirm-email?token=...
// Come in VerifyEmailView la conferma parte solo premendo il pulsante, così gli scanner
// dei client di posta che aprono il link non consumano il token.
const route = useRoute()
const token = typeof route.query.token === 'string' ? route.query.token : ''

// stati possibili: 'ready' | 'loading' | 'done' | 'error'
const state = ref(token ? 'ready' : 'error')
const errorMsgKey = ref(token ? '' : 'verify.missingToken')
const newEmail = ref('')

async function confirm() {
  state.value = 'loading'
  const res = await confirmEmailChange(token)

  if (res.ok) {
    newEmail.value = res.data.email
    state.value = 'done'
  } else {
    // 400 INVALID_TOKEN, 410 TOKEN_EXPIRED, 409 EMAIL_ALREADY_EXISTS, rete…
    errorMsgKey.value = errorKey(res.error)
    state.value = 'error'
  }
}
</script>

<template>
  <section class="card center glass-panel">
    <template v-if="state === 'ready' || state === 'loading'">
      <div class="icon-circle"><i class="fa-regular fa-envelope-open" aria-hidden="true"></i></div>
      <h1>{{ t('confirm.heading') }}</h1>
      <p class="muted">{{ t('confirm.text') }}</p>
      <button class="btn btn-blue" type="button" :disabled="state === 'loading'" @click="confirm">
        <span class="btn-dot"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
        {{ state === 'loading' ? t('verify.loading') : t('confirm.submit') }}
      </button>
    </template>

    <template v-else-if="state === 'done'">
      <div class="icon-circle ok"><i class="fa-solid fa-check" aria-hidden="true"></i></div>
      <h1>{{ t('confirm.doneTitle') }}</h1>
      <p class="muted" role="status">{{ t('confirm.doneText', { email: newEmail }) }}</p>
    </template>

    <template v-else>
      <div class="icon-circle ko"><i class="fa-solid fa-xmark" aria-hidden="true"></i></div>
      <h1>{{ t('confirm.errorTitle') }}</h1>
      <p class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
      </p>
      <p class="muted">{{ t('confirm.errorHint') }}</p>
    </template>

    <!-- /app/profile porta al login chi non è entrato -->
    <RouterLink v-if="state === 'done' || state === 'error'" to="/app/profile" class="btn btn-outline">
      {{ t(session.user ? 'confirm.toProfile' : 'verify.toLogin') }}
    </RouterLink>
  </section>
</template>
