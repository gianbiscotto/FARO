<script setup>
import { computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import GoogleButton from '@/components/GoogleButton.vue'

// In US-01 questa pagina serve solo come destinazione dei redirect di errore di Google
// (/auth/login?error=...). Il form di accesso con email e password si aggiunge con US-02.
const ERRORS = {
  oauth_failed: 'Accesso con Google annullato o non riuscito. Riprova.',
  csrf_state_mismatch: 'La sessione di accesso con Google è scaduta. Riprova.',
  operator_sso_not_allowed: "L'accesso con Google è riservato ai cittadini. Gli operatori accedono con email e password."
}

const route = useRoute()
const errorMessage = computed(() => {
  const code = route.query.error
  if (!code) return ''
  return ERRORS[code] || 'Accesso con Google non riuscito. Riprova.'
})
</script>

<template>
  <section class="card glass-panel">
    <div>
      <h1>Accedi</h1>
      <p class="muted">L'accesso con email e password sarà disponibile con US-02.</p>
    </div>

    <p v-if="errorMessage" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ errorMessage }}</span>
    </p>

    <GoogleButton />

    <div class="card-footer">
      <span>Non hai un account?</span>
      <RouterLink to="/auth/register" class="btn btn-outline">Crea account</RouterLink>
    </div>
  </section>
</template>
