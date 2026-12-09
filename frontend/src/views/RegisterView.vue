<script setup>
import { ref, reactive } from 'vue'
import { RouterLink } from 'vue-router'
import { register } from '@/api/auth.js'
import { nicknameError, emailError, passwordError } from '@/validators.js'
import GoogleButton from '@/components/GoogleButton.vue'
import ResendVerification from '@/components/ResendVerification.vue'

const nickname = ref('')
const email = ref('')
const password = ref('')
const showPassword = ref(false)

const fieldErrors = reactive({ nickname: '', email: '', password: '' })
const errorMessage = ref('')     // errore generale (409, 429, rete…)
const loading = ref(false)
const registeredEmail = ref('')  // valorizzata dopo il 201: mostra il messaggio "controlla la posta"

// AC-US01-02: controllo dei formati prima di chiamare il server
function validate() {
  fieldErrors.nickname = nicknameError(nickname.value)
  fieldErrors.email = emailError(email.value)
  fieldErrors.password = passwordError(password.value)
  return !fieldErrors.nickname && !fieldErrors.email && !fieldErrors.password
}

async function submit() {
  errorMessage.value = ''
  if (!validate()) return

  loading.value = true
  const res = await register(nickname.value.trim(), email.value.trim(), password.value)
  loading.value = false

  if (res.ok) {
    // AC-US01-01: account creato in pending_verification, email inviata
    registeredEmail.value = res.data.email
    return
  }

  // 400 VALIDATION_ERROR: il server indica il campo sbagliato in error.details
  if (res.error.details) {
    for (const d of res.error.details) {
      if (d.field in fieldErrors) fieldErrors[d.field] = d.message
    }
  }
  // 409 RESOURCE_ALREADY_EXISTS (AC-US01-03), 429 RATE_LIMIT_EXCEEDED, rete…
  errorMessage.value = res.error.message
}
</script>

<template>
  <section class="card">
    <!-- Dopo la registrazione: AC-US01-01 -->
    <template v-if="registeredEmail">
      <h1>Controlla la tua email</h1>
      <p class="muted">
        Abbiamo inviato un link di conferma a <strong>{{ registeredEmail }}</strong>.
        Il link vale 24 ore: aprilo per attivare l'account.
      </p>
      <p class="muted">Non è arrivato nulla? Controlla lo spam o richiedine uno nuovo.</p>
      <ResendVerification :email="registeredEmail" />
    </template>

    <!-- Form di registrazione -->
    <template v-else>
      <h1>Crea il tuo account</h1>
      <p class="muted">Registrati con email e password o continua con Google.</p>

      <form novalidate @submit.prevent="submit">
        <label for="nickname">Nickname</label>
        <input id="nickname" v-model="nickname" type="text" autocomplete="username"
               :aria-invalid="!!fieldErrors.nickname" aria-describedby="nickname-error" />
        <p id="nickname-error" class="field-error">{{ fieldErrors.nickname }}</p>

        <label for="email">Email</label>
        <input id="email" v-model="email" type="email" autocomplete="email"
               :aria-invalid="!!fieldErrors.email" aria-describedby="email-error" />
        <p id="email-error" class="field-error">{{ fieldErrors.email }}</p>

        <label for="password">Password</label>
        <div class="password-row">
          <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'"
                 autocomplete="new-password"
                 :aria-invalid="!!fieldErrors.password" aria-describedby="password-error" />
          <button type="button" class="button-quiet" @click="showPassword = !showPassword"
                  :aria-pressed="showPassword">
            {{ showPassword ? 'Nascondi' : 'Mostra' }}
          </button>
        </div>
        <p id="password-error" class="field-error">{{ fieldErrors.password }}</p>

        <p v-if="errorMessage" class="status-error" role="alert">{{ errorMessage }}</p>

        <button class="button-primary" type="submit" :disabled="loading">
          {{ loading ? 'Registrazione…' : 'Registrati' }}
        </button>
      </form>

      <div class="divider"><span>oppure</span></div>
      <GoogleButton />

      <p class="muted small">
        Hai già un account? <RouterLink to="/auth/login">Accedi</RouterLink>
      </p>
    </template>
  </section>
</template>
