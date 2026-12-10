<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { changePassword } from '@/api/auth.js'
import { passwordError } from '@/validators.js'
import { session, loadSession, endSession, homeFor } from '@/session.js'
import { t, errorKey } from '@/i18n'

// AC-US02-04 / AC-US02-05: l'operatore comunale entra con la password temporanea
// ricevuta dal Comune e deve sceglierne una nuova prima di usare l'app.
// Finché non lo fa, il router lo riporta sempre qui (vedi router/index.js).
const router = useRouter()

const currentPassword = ref('')
const newPassword = ref('')
const newPassword2 = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMsgKey = ref('')

function validate() {
  if (!currentPassword.value) return 'pwd.errCurrent'
  if (passwordError(newPassword.value)) return 'reg.errPass'
  if (newPassword.value !== newPassword2.value) return 'reg.errMatch'
  if (newPassword.value === currentPassword.value) return 'pwd.errSame'
  return ''
}

async function submit() {
  errorMsgKey.value = validate()
  if (errorMsgKey.value) return

  loading.value = true
  const res = await changePassword(currentPassword.value, newPassword.value)
  loading.value = false

  if (res.ok) {
    // Il server ha emesso il cookie definitivo: rileggiamo la sessione con pieni privilegi
    await loadSession()
    return router.replace(homeFor(session.user))
  }

  if (res.status === 401 && res.error.code === 'UNAUTHORIZED') {
    // Il token provvisorio dura 30 minuti: se è scaduto si rifà il login
    await endSession()
    return router.replace({ name: 'login' })
  }
  // 401 INVALID_CREDENTIALS = password attuale sbagliata, 400 = nuova password non valida
  errorMsgKey.value = res.error.code === 'INVALID_CREDENTIALS' ? 'pwd.errWrongCurrent' : errorKey(res.error)
}

async function cancel() {
  await endSession()
  router.replace({ name: 'login' })
}
</script>

<template>
  <section class="card glass-panel">
    <div>
      <h1>{{ t('pwd.heading') }}</h1>
      <!-- Niente card-sub: questo testo spiega perché l'utente è qui, resta visibile anche su schermi bassi -->
      <p class="muted">{{ t('pwd.sub') }}</p>
    </div>

    <form novalidate @submit.prevent="submit">
      <label for="current-password" class="sr-only">{{ t('pwd.current') }}</label>
      <div class="field has-toggle">
        <i class="fa-solid fa-key" aria-hidden="true"></i>
        <input id="current-password" v-model="currentPassword" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="current-password"
               :placeholder="t('pwd.current')" aria-describedby="pwd-error" />
        <button type="button" class="pw-toggle" @click="showPassword = !showPassword"
                :aria-pressed="showPassword" :aria-label="showPassword ? t('reg.hidePass') : t('reg.showPass')">
          <i :class="showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'" aria-hidden="true"></i>
        </button>
      </div>

      <label for="new-password" class="sr-only">{{ t('pwd.new') }}</label>
      <div class="field">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="new-password" v-model="newPassword" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
               :placeholder="t('pwd.new')" aria-describedby="pwd-error" />
      </div>

      <label for="new-password2" class="sr-only">{{ t('reg.repeat') }}</label>
      <div class="field">
        <i class="fa-solid fa-lock" aria-hidden="true"></i>
        <input id="new-password2" v-model="newPassword2" class="glass-input"
               :type="showPassword ? 'text' : 'password'" autocomplete="new-password"
               :placeholder="t('reg.repeat')" aria-describedby="pwd-error" />
      </div>

      <p class="muted">{{ t('reg.errPass') }}</p>

      <p v-if="errorMsgKey" id="pwd-error" class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
      </p>

      <button class="btn btn-blue" type="submit" :disabled="loading">
        <span class="btn-dot"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
        {{ loading ? t('pwd.loading') : t('pwd.submit') }}
      </button>
    </form>

    <div class="card-footer">
      <span>{{ t('pwd.notNow') }}</span>
      <button type="button" class="btn btn-outline" @click="cancel">{{ t('session.logout') }}</button>
    </div>
  </section>
</template>
