<script setup>
import { computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { t } from '@/i18n'
import GoogleButton from '@/components/GoogleButton.vue'

// In US-01 questa pagina serve solo come destinazione dei redirect di errore di Google
// (/auth/login?error=...). Il form di accesso con email e password si aggiunge con US-02.
const ERRORS = {
  oauth_failed: 'login.errOauth',
  csrf_state_mismatch: 'login.errState',
  operator_sso_not_allowed: 'login.errOperator'
}

const route = useRoute()
const errorMsgKey = computed(() => {
  const code = route.query.error
  if (!code) return ''
  return ERRORS[code] || 'login.errOauth'
})
</script>

<template>
  <section class="card glass-panel">
    <div>
      <h1>{{ t('login.heading') }}</h1>
      <p class="muted card-sub">{{ t('login.soon') }}</p>
    </div>

    <p v-if="errorMsgKey" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
    </p>

    <GoogleButton />

    <div class="card-footer">
      <span>{{ t('login.noAccount') }}</span>
      <RouterLink to="/auth/register" class="btn btn-outline">{{ t('login.toRegister') }}</RouterLink>
    </div>
  </section>
</template>
