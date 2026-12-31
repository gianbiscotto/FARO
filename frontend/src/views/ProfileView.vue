<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { getProfile, updateProfile } from '@/api/user.js'
import { session, endSession, clearSession } from '@/session.js'
import { LANGS, setLang, t, errorKey } from '@/i18n'
import { a11yOn, toggleA11y } from '@/a11y.js'
import NicknameForm from '@/components/NicknameForm.vue'
import EmailChangeForm from '@/components/EmailChangeForm.vue'
import DeleteAccountDialog from '@/components/DeleteAccountDialog.vue'

// US-03: pagina Profilo (MU-Fig.4). La sezione Privacy del mockup arriva con US-04.
const LANG_NAMES = { it: 'Italiano', en: 'English', de: 'Deutsch' }

const router = useRouter()

const profile = ref(null)        // dati arrivati da GET /api/user/profile
const errorMsgKey = ref('')
const okMsg = ref(null)          // messaggio verde: { key, params }
const editing = ref('')          // modulo aperto: '' | 'nickname' | 'email'
const showDelete = ref(false)
const deleted = ref(false)       // true dopo l'eliminazione dell'account
const savingLang = ref(false)

const isOperator = computed(() => profile.value.role === 'operator')
const isGoogle = computed(() => profile.value.authProvider === 'google')

// AC-US03-06: email bloccata per account Google e operatori (il server risponderebbe 403)
const emailNote = computed(() => {
  if (isOperator.value) return 'profile.emailOperator'
  if (isGoogle.value) return 'profile.emailGoogle'
  return 'profile.emailSub'
})
const canChangeEmail = computed(() => !isOperator.value && !isGoogle.value)

// AC-US03-01
async function load() {
  errorMsgKey.value = ''
  const res = await getProfile()
  if (res.ok) profile.value = res.data.user
  else if (res.error.code === 'UNAUTHORIZED') sessionExpired()
  else errorMsgKey.value = errorKey(res.error)
}
onMounted(load)

// Apre un modulo (o lo chiude, con '') e toglie i messaggi vecchi
function open(name) {
  editing.value = name
  errorMsgKey.value = ''
  okMsg.value = null
}

// RNF9 (tastiera): quando un modulo si chiude, il focus torna al pulsante che l'aveva aperto
// (matita o "Cambia"), invece di perdersi e ripartire dall'inizio della pagina
const nickBtn = ref(null)
const emailBtn = ref(null)

function closeForm() {
  const btn = editing.value === 'email' ? emailBtn : nickBtn
  open('')
  nextTick(() => btn.value?.focus())
}

// AC-US03-02
function onNicknameSaved(user) {
  profile.value = user
  session.user.nickname = user.nickname   // così cambia anche il saluto nelle altre pagine
  closeForm()
  okMsg.value = { key: 'profile.nickSaved' }
}

// AC-US03-04
function onEmailSent(email) {
  closeForm()
  okMsg.value = { key: 'profile.emailSent', params: { email } }
}

// AC-US03-03: la lingua si salva nell'account (email comprese) e cambia subito l'interfaccia
async function chooseLang(code) {
  if (savingLang.value) return            // un salvataggio alla volta
  open('')
  savingLang.value = true
  const res = await updateProfile({ preferredLanguage: code })
  savingLang.value = false

  if (res.ok) {
    profile.value = res.data.user
    setLang(code)
    okMsg.value = { key: 'profile.langSaved' }
  } else if (res.error.code === 'UNAUTHORIZED') {
    sessionExpired()
  } else {
    errorMsgKey.value = errorKey(res.error)
  }
}

// AC-US03-07: il server ha già cancellato il cookie di sessione
function onDeleted() {
  showDelete.value = false
  deleted.value = true
  clearSession()
}

async function logout() {
  await endSession()
  router.replace({ name: 'login' })
}

// 401 durante una qualsiasi operazione: si rifà il login e poi si torna qui
function sessionExpired() {
  clearSession()
  router.replace({ name: 'login', query: { redirect: '/app/profile' } })
}
</script>

<template>
  <!-- Dopo l'eliminazione dell'account -->
  <section v-if="deleted" class="card center glass-panel">
    <div class="icon-circle ok"><i class="fa-solid fa-check" aria-hidden="true"></i></div>
    <h1>{{ t('profile.deletedTitle') }}</h1>
    <p class="muted" role="status">{{ t('profile.deletedText') }}</p>
    <RouterLink to="/app/map" class="btn btn-outline">{{ t('profile.backHome') }}</RouterLink>
  </section>

  <!-- Caricamento, oppure errore di rete con "Riprova" -->
  <section v-else-if="!profile" class="card center glass-panel">
    <h1>{{ t('profile.heading') }}</h1>
    <p v-if="!errorMsgKey" class="muted" role="status">{{ t('profile.loading') }}</p>
    <template v-else>
      <p class="alert alert-error" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
      </p>
      <button type="button" class="btn btn-outline" @click="load">{{ t('profile.retry') }}</button>
    </template>
  </section>

  <div v-else class="profile">
    <h1>{{ t('profile.heading') }}</h1>

    <!-- Chi sono: iniziale, nickname, email, tipo di account -->
    <section class="profile-card glass-panel">
      <div class="profile-row">
        <div class="avatar" aria-hidden="true">{{ profile.nickname.charAt(0).toUpperCase() }}</div>
        <div class="profile-text">
          <div class="profile-name">{{ profile.nickname }}</div>
          <div class="profile-sub">{{ profile.email }}</div>
          <span class="profile-badge">{{ t(isOperator ? 'profile.badgeOperator' : 'profile.badge') }}</span>
        </div>
        <button v-if="editing !== 'nickname'" ref="nickBtn" type="button" class="round-btn"
                :aria-label="t('profile.editNick')" @click="open('nickname')">
          <i class="fa-solid fa-pen" aria-hidden="true"></i>
        </button>
      </div>
      <NicknameForm v-if="editing === 'nickname'" :nickname="profile.nickname"
                    @saved="onNicknameSaved" @cancel="closeForm" @expired="sessionExpired" />
    </section>

    <p v-if="okMsg" class="alert alert-ok" role="status">
      <i class="fa-solid fa-circle-check" aria-hidden="true"></i><span>{{ t(okMsg.key, okMsg.params) }}</span>
    </p>
    <p v-if="errorMsgKey" class="alert alert-error" role="alert">
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>{{ t(errorMsgKey) }}</span>
    </p>

    <h2>{{ t('profile.account') }}</h2>
    <section class="profile-card glass-card">
      <div class="profile-row">
        <i class="row-icon fa-solid fa-envelope" aria-hidden="true"></i>
        <div class="profile-text">
          <div class="row-title">{{ t('profile.email') }}</div>
          <div class="profile-sub wrap">{{ t(emailNote) }}</div>
        </div>
        <button v-if="canChangeEmail && editing !== 'email'" ref="emailBtn" type="button" class="btn btn-outline"
                :aria-label="t('profile.changeEmail')" @click="open('email')">
          {{ t('profile.change') }}
        </button>
      </div>
      <EmailChangeForm v-if="editing === 'email'" :current-email="profile.email"
                       @sent="onEmailSent" @cancel="closeForm" @expired="sessionExpired" />
    </section>

    <h2>{{ t('profile.accessibility') }}</h2>
    <section class="profile-card glass-card">
      <div class="profile-row">
        <i class="row-icon fa-solid fa-circle-half-stroke" aria-hidden="true"></i>
        <div class="profile-text">
          <div id="lbl-a11y" class="row-title">{{ t('profile.contrast') }}</div>
          <div class="profile-sub wrap">{{ t('profile.contrastSub') }}</div>
        </div>
        <button type="button" role="switch" class="switch" :aria-checked="a11yOn"
                aria-labelledby="lbl-a11y" @click="toggleA11y">
          <span class="switch-knob"></span>
          <span class="switch-text" aria-hidden="true">{{ t(a11yOn ? 'sw.on' : 'sw.off') }}</span>
        </button>
      </div>
    </section>

    <h2 id="lang-title">{{ t('profile.language') }}</h2>
    <!-- aria-disabled e non disabled: un pulsante disabled perde il focus della tastiera -->
    <div class="lang-choices" role="group" aria-labelledby="lang-title">
      <button v-for="code in LANGS" :key="code" type="button" class="lang-choice" :lang="code"
              :aria-label="LANG_NAMES[code]" :aria-pressed="profile.preferredLanguage === code"
              :aria-disabled="savingLang" @click="chooseLang(code)">
        {{ code.toUpperCase() }}
      </button>
    </div>

    <button type="button" class="btn profile-logout glass-card" @click="logout">
      <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>{{ t('session.logout') }}
    </button>

    <!-- Gli operatori non possono eliminarsi da soli (AC-US03-07) -->
    <button v-if="!isOperator" type="button" class="link-button danger" @click="showDelete = true">
      {{ t('profile.delete') }}
    </button>
    <DeleteAccountDialog v-if="showDelete" :is-google="isGoogle"
                         @deleted="onDeleted" @close="showDelete = false" @expired="sessionExpired" />
  </div>
</template>
