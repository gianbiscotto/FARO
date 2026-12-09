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
const password2 = ref('')
const consent = ref(false)
const showPassword = ref(false)

const fieldErrors = reactive({ nickname: '', email: '', password: '', password2: '', consent: '' })
const errorMessage = ref('')     // errore generale (409, 429, rete…)
const loading = ref(false)
const registeredEmail = ref('')  // valorizzata dopo il 201: mostra il messaggio "controlla la posta"
const showResend = ref(false)

// AC-US01-02: controllo dei formati prima di chiamare il server
function validate() {
  fieldErrors.nickname = nicknameError(nickname.value)
  fieldErrors.email = emailError(email.value)
  fieldErrors.password = passwordError(password.value)
  fieldErrors.password2 = password.value === password2.value ? '' : 'Le due password non coincidono.'
  fieldErrors.consent = consent.value ? '' : 'Per continuare devi accettare il consenso.'
  return Object.values(fieldErrors).every(e => !e)
}

async function submit() {
  errorMessage.value = ''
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
      if (d.field in fieldErrors) fieldErrors[d.field] = d.message
    }
  }
  // 409 RESOURCE_ALREADY_EXISTS (AC-US01-03), 429 RATE_LIMIT_EXCEEDED, rete…
  errorMessage.value = res.error.message
}
</script>

<template>
  <!-- Dopo la registrazione: AC-US01-01 -->
  <section v-if="registeredEmail" class="card center glass-panel">
    <div class="icon-circle"><i class="fa-regular fa-envelope" aria-hidden="true"></i></div>
    <h1>Controlla la tua email</h1>
    <p class="muted">
      Abbiamo inviato un link di conferma a <strong>{{ registeredEmail }}</strong>.
      Il link vale 24 ore: aprilo per attivare l'account.
    </p>
    <button v-if="!showResend" type="button" class="link-button" @click="showResend = true">
      Non è arrivato nulla? Reinvia email di verifica
    </button>
    <ResendVerification v-else :email="registeredEmail" />
  </section>

  <!-- Form di registrazione -->
  <section v-else class="card glass-panel">
    <div>
      <h1>Crea il tuo account</h1>
      <p class="muted">Registrati con email e password o continua con Google.</p>
    </div>

    <form novalidate @submit.prevent="submit">
      <label for="nickname">Nickname</label>
      <div class="field">
        <i class="fa-regular fa-user" aria-hidden="true"></i>
        <input id="nickname" v-model="nickname" class="glass-input" type="text" maxlength="30"
               autocomplete="username" placeholder="es. mario_rossi"
               :aria-invalid="!!fieldErrors.nickname" aria-describedby="nickname-error" />
      </div>
      <p id="nickname-error" class="field-error">{{ fieldErrors.nickname }}</p>

      <label for="email">Email</label>
      <div class="field">
        <i class="fa-regular fa-envelope" aria-hidden="true"></i>
        <input id="email" v-model="email" class="glass-input" type="email" autocomplete="email"
               placeholder="nome@esempio.it"
               :aria-invalid="!!fieldErrors.email" aria-describedby="email-error" />
      </div>
      <p id="email-error" class="field-error">{{ fieldErrors.email }}</p>

      <label for="password">Password</label>
      <div class="field has-toggle">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="password" v-model="password" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
               placeholder="Almeno 8 caratteri"
               :aria-invalid="!!fieldErrors.password" aria-describedby="password-error" />
        <button type="button" class="pw-toggle" @click="showPassword = !showPassword"
                :aria-pressed="showPassword" :aria-label="showPassword ? 'Nascondi password' : 'Mostra password'">
          <i :class="showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'" aria-hidden="true"></i>
        </button>
      </div>
      <p id="password-error" class="field-error">{{ fieldErrors.password }}</p>

      <label for="password2">Ripeti la password</label>
      <div class="field">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="password2" v-model="password2" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
               placeholder="Ripeti la password"
               :aria-invalid="!!fieldErrors.password2" aria-describedby="password2-error" />
      </div>
      <p id="password2-error" class="field-error">{{ fieldErrors.password2 }}</p>

      <!-- Consenso (MU-Fig.2), come in GallSimbo: obbligatorio per registrarsi -->
      <label class="consent glass-panel">
        <input v-model="consent" type="checkbox" class="consent-input" aria-describedby="consent-error" />
        <span class="consent-box"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
        <span class="consent-text">Acconsento all'uso di posizione e dati per far funzionare l'app</span>
      </label>
      <p id="consent-error" class="field-error">{{ fieldErrors.consent }}</p>

      <p v-if="errorMessage" class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ errorMessage }}</span>
      </p>

      <button class="btn btn-blue" type="submit" :disabled="loading">
        <span class="btn-dot"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
        {{ loading ? 'Registrazione…' : 'Crea account' }}
      </button>
    </form>

    <div class="divider">oppure</div>
    <GoogleButton label="Registrati con Google" />

    <div class="card-footer">
      <span>Hai già un account?</span>
      <RouterLink to="/auth/login" class="btn btn-outline">Accedi</RouterLink>
    </div>
  </section>
</template>
